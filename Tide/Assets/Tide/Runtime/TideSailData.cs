using UnityEngine;

namespace Milk.Tide
{
    // Metadata only. Runtime never requests read access to an uploaded mesh.
    public sealed class TideSailData : MonoBehaviour
    {
        public Mesh source;
        public Matrix4x4[] bind;
        public int[] joints;
        public const int MaxBones = 12;

        // Noncombat single-mesh scenery rigs only. The importer also checks every influence and material.
        static readonly int[] allowed = {
            1852, 1854, 1855, 1857, 1862, 1864, 1869, 1871, 1872, 1873,
            1875, 1880, 1883, 1884, 1888, 1891, 1892, 1893, 1894, 1895,
            1896, 1898, 1899, 1900, 1902, 1903, 1904, 1905, 1908, 1913,
            1918, 1919, 1920, 1921, 1922, 1923, 1925, 1926, 1927, 1928,
            1931, 1932, 1933, 1934, 1935, 1936, 1937, 1938, 1939, 1941,
            1942, 1943, 1945, 1946, 1947,
        };
        public static bool Allows(int id) => System.Array.BinarySearch(allowed, id) >= 0;
    }
}
