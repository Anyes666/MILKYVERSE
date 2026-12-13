"""Redact stored File Browser directories in Blender 5.2 format 17-01 files.

This utility writes only new files into a caller-selected output folder.
It verifies byte equivalence after masking the directory fields, compares
Blender opens with auto execution disabled, and leaves the originals intact.
"""

import argparse
import ctypes as ct
import hashlib
import json
from pathlib import Path
import re
import struct
import subprocess
from typing import NamedTuple


class Buffer(ct.Structure):
    _fields_ = [("address", ct.c_void_p), ("size", ct.c_size_t), ("offset", ct.c_size_t)]


class Zstd:
    def __init__(self, library):
        self.dll = ct.CDLL(str(library))
        signatures = {
            "ZSTD_createDStream": ([], ct.c_void_p),
            "ZSTD_freeDStream": ([ct.c_void_p], ct.c_size_t),
            "ZSTD_initDStream": ([ct.c_void_p], ct.c_size_t),
            "ZSTD_decompressStream": ([ct.c_void_p, ct.POINTER(Buffer), ct.POINTER(Buffer)], ct.c_size_t),
            "ZSTD_compressBound": ([ct.c_size_t], ct.c_size_t),
            "ZSTD_compress": ([ct.c_void_p, ct.c_size_t, ct.c_void_p, ct.c_size_t, ct.c_int], ct.c_size_t),
            "ZSTD_isError": ([ct.c_size_t], ct.c_uint),
        }
        for name, (args, returns) in signatures.items():
            func = getattr(self.dll, name)
            func.argtypes = args
            func.restype = returns

    def check(self, result):
        if self.dll.ZSTD_isError(result):
            raise ValueError("Zstandard request failed")
        return result

    def decompress(self, path):
        data = path.read_bytes()
        if not data.startswith(b"\x28\xb5\x2f\xfd"):
            raise ValueError("Input is not a Zstandard-compressed Blender file")
        stream = self.dll.ZSTD_createDStream()
        if not stream:
            raise MemoryError("Cannot allocate a Zstandard decoder")
        try:
            self.check(self.dll.ZSTD_initDStream(stream))
            encoded = ct.create_string_buffer(data)
            source = Buffer(ct.addressof(encoded), len(data), 0)
            workspace = ct.create_string_buffer(1024 * 1024)
            output = bytearray()
            while source.offset < source.size:
                dest = Buffer(ct.addressof(workspace), len(workspace), 0)
                remaining = self.check(self.dll.ZSTD_decompressStream(
                    stream, ct.byref(dest), ct.byref(source)
                ))
                output.extend(workspace.raw[:dest.offset])
            if remaining:
                raise ValueError("Incomplete Zstandard stream")
            return output
        finally:
            self.dll.ZSTD_freeDStream(stream)

    def compress(self, data):
        source = (ct.c_char * len(data)).from_buffer(data)
        dest = ct.create_string_buffer(self.dll.ZSTD_compressBound(len(data)))
        written = self.check(self.dll.ZSTD_compress(dest, len(dest), source, len(data), 3))
        return dest.raw[:written]


class Block(NamedTuple):
    code: bytes
    schema: int
    size: int
    count: int
    payload: int


def blocks(data):
    if not re.fullmatch(rb"BLENDER17-01v05\d{2}", bytes(data[:17])):
        raise ValueError("Unsupported Blender file header")
    offset = 17
    layout = struct.Struct("<4sIQQQ")
    output = []
    while offset + layout.size <= len(data):
        code, schema, _old_address, size, count = layout.unpack_from(data, offset)
        begin = offset + layout.size
        offset = begin + size
        if offset > len(data):
            raise ValueError("Incomplete Blender block")
        output.append(Block(code, schema, size, count, begin))
        if code == b"ENDB":
            if offset != len(data):
                raise ValueError("Unexpected bytes after Blender end block")
            return output
    raise ValueError("Blender end block is missing")


def schema(data):
    offset = 0

    def marker(value):
        nonlocal offset
        if data[offset:offset + 4] != value:
            raise ValueError("Unsupported Blender schema marker")
        offset += 4

    def ints(fmt):
        nonlocal offset
        result = struct.unpack_from("<" + fmt, data, offset)
        offset += struct.calcsize("<" + fmt)
        return result

    def strings(section):
        nonlocal offset
        marker(section)
        count, = ints("I")
        values = []
        for _ in range(count):
            end = data.index(0, offset)
            values.append(data[offset:end].decode("ascii"))
            offset = end + 1
        offset = (offset + 3) & ~3
        return values

    marker(b"SDNA")
    names = strings(b"NAME")
    types = strings(b"TYPE")
    marker(b"TLEN")
    sizes = ints(f"{len(types)}H")
    offset = (offset + 3) & ~3
    marker(b"STRC")
    count, = ints("I")
    records = []
    for _ in range(count):
        type_id, field_count = ints("HH")
        fields = []
        for _ in range(field_count):
            member_type, member_name = ints("HH")
            fields.append((types[member_type], sizes[member_type], names[member_name]))
        records.append((types[type_id], sizes[type_id], fields))
    return records


def directory_fields(data):
    file_blocks = blocks(data)
    dna, = (block for block in file_blocks if block.code == b"DNA1")
    definitions = schema(data[dna.payload:dna.payload + dna.size])
    identifier, = (index for index, entry in enumerate(definitions) if entry[0] == "FileSelectParams")
    _, record_size, fields = definitions[identifier]
    title = re.fullmatch(r"title\[(\d+)\]", fields[0][2])
    directory = re.fullmatch(r"dir\[(\d+)\]", fields[1][2])
    if fields[0][:2] != ("char", 1) or fields[1][:2] != ("char", 1) or not title or not directory:
        raise ValueError("Unsupported FileSelectParams field order")
    field_offset = int(title[1])
    field_size = int(directory[1])
    if field_size < 3 or field_offset + field_size > record_size:
        raise ValueError("Invalid File Browser directory field")
    for block in file_blocks:
        if block.schema != identifier:
            continue
        if block.code != b"DATA" or block.count * record_size != block.size:
            raise ValueError("Invalid FileSelectParams data block")
        for index in range(block.count):
            start = block.payload + index * record_size + field_offset
            yield start, field_size


def old_directory_fields(data):
    for start, size in directory_fields(data):
        previous = bytes(data[start:start + size])
        current = previous.split(b"\x00", 1)[0]
        if re.match(rb"^(?:[A-Za-z]:[/\\]|\\\\|/(?!/))", current):
            yield start, previous


def digest(data):
    return hashlib.sha256(data).hexdigest()


BLENDER_CHECK = '''
import bpy
from collections import Counter
import json
import sys

source = sys.argv[-1]
operation = bpy.ops.wm.open_mainfile(filepath=source, use_scripts=False, load_ui=True)
assert "FINISHED" in operation
data = bpy.data
payload = {
    "version": list(data.version),
    "objects": len(data.objects),
    "object_types": dict(Counter(o.type for o in data.objects)),
    "meshes": len(data.meshes),
    "vertices": sum(len(m.vertices) for m in data.meshes),
    "polygons": sum(len(m.polygons) for m in data.meshes),
    "materials": len(data.materials),
    "actions": len(data.actions),
    "scenes": len(data.scenes),
    "libraries": len(data.libraries),
    "images": sorted((i.source, len(i.packed_files), *i.size) for i in data.images),
    "missing_data_ids": sum(bool(i.is_missing) for i in data.images),
    "dependency_kinds": {
        "unpacked": len(set(bpy.utils.blend_paths(packed=False))),
        "all": len(set(bpy.utils.blend_paths(packed=True))),
    },
}
print("ECHO_BLEND_REOPEN " + json.dumps(payload))
'''


def reopen(blender, source):
    argv = [
        str(blender), "--background", "--factory-startup", "--disable-autoexec",
        "--threads", "1", "--python-exit-code", "1",
        "--python-expr", BLENDER_CHECK, "--", str(source),
    ]
    run = subprocess.run(argv, stdin=subprocess.DEVNULL, capture_output=True, timeout=45)
    marker = b"ECHO_BLEND_REOPEN "
    for line in run.stdout.splitlines():
        if line.startswith(marker) and run.returncode == 0:
            return json.loads(line[len(marker):])
    raise RuntimeError("Blender did not reopen a file successfully")


def sanitize(source, output, zstd, blender, baseline):
    source_hash = digest(source.read_bytes())
    original = zstd.decompress(source)
    original_uncompressed = digest(original)
    fields = list(old_directory_fields(original))
    for start, previous in fields:
        original[start:start + len(previous)] = b"//".ljust(len(previous), b"\x00")
    sanitized_uncompressed = digest(original)
    if list(old_directory_fields(original)):
        raise ValueError("Absolute File Browser path remains")
    for _, previous in fields:
        value = previous.split(b"\x00", 1)[0]
        if value in original:
            raise ValueError("Original File Browser path also occurs outside target fields")
    encoded = zstd.compress(original)
    del original
    if source.resolve() == output.resolve():
        raise ValueError("The output must be distinct from the source")
    with output.open("xb") as handle:
        handle.write(encoded)
    reopened_data = zstd.decompress(output)
    if digest(reopened_data) != sanitized_uncompressed:
        raise ValueError("Sanitized compressed data was not preserved")
    for start, previous in fields:
        reopened_data[start:start + len(previous)] = previous
    if digest(reopened_data) != original_uncompressed:
        raise ValueError("Bytes outside known directory fields changed")
    del reopened_data
    baseline_stats = baseline if baseline is not None else reopen(blender, source)
    output_stats = reopen(blender, output)
    for field, value in baseline_stats.items():
        if output_stats[field] != value:
            raise ValueError("Blender reopened with different resource statistics")
    if digest(source.read_bytes()) != source_hash:
        raise ValueError("Input changed during verification")
    return {
        "filename": source.name,
        "cleared_directory_fields": len(fields),
        "source_sha256": source_hash,
        "sanitized_sha256": digest(encoded),
        "sanitized_bytes": len(encoded),
        "decoded_sha256": sanitized_uncompressed,
        "verified_unchanged_outside_fields": True,
        "blender_reopen": output_stats,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--blender", type=Path, required=True)
    parser.add_argument("--zstd", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--verified-baseline", type=Path,
                        help="Optional report.json with checked source SHA-256 and Blender statistics")
    parser.add_argument("source", type=Path, nargs="+")
    args = parser.parse_args()
    known_files = {}
    if args.verified_baseline:
        known_files = {
            row["sha256"]: {key: row[key] for key in (
                "objects", "object_types", "scenes", "meshes", "vertices", "polygons", "actions",
            )}
            for row in json.loads(args.verified_baseline.read_text(encoding="utf-8"))
            if "open_error" not in row
        }
    args.output.mkdir(parents=True, exist_ok=True)
    zstd = Zstd(args.zstd)
    results = []
    for source in args.source:
        source = source.resolve()
        output = args.output.resolve() / source.name
        row = sanitize(source, output, zstd, args.blender, known_files.get(digest(source.read_bytes())))
        results.append(row)
        print(json.dumps({"filename": row["filename"], "fields": row["cleared_directory_fields"],
                          "byte_equivalence": True, "reopened": True}, ensure_ascii=True), flush=True)
    with (args.output / "sanitization-report.json").open("x", encoding="utf-8") as handle:
        json.dump(results, handle, ensure_ascii=False, indent=2)
        handle.write("\n")


if __name__ == "__main__":
    main()
