using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    // HUD and menus. Collect in painter order, including text, then submit a
    // small number of meshes. No render target or downsampling of the UI.
    sealed class TideHudBatch
    {
        struct Item
        {
            public Rect box, source, disc;
            public Texture2D image;
            public Color32 tint;
            public float radius, angle, shadow;
            public Vector2 pivot;
            public Label label;
        }
        sealed class Label
        {
            // One generator per visible label slot, reused on subsequent frames.
            // Its cache is keyed by Unity's full text generation settings.
            internal readonly TextGenerator generator = new TextGenerator(24);
            internal readonly List<UIVertex> vertices = new List<UIVertex>(96);
            internal string text;
            internal TextGenerationSettings settings;
            int preparedRevision = -1;
            string preparedText;
            TextGenerationSettings preparedSettings;
            internal void Prepare(int revision)
            {
                if (preparedRevision != revision) generator.Invalidate();
                else if (text == preparedText && settings.Equals(preparedSettings)) return;
                if (!generator.Populate(text, settings))
                    throw new System.InvalidOperationException("HUD text layout failed");
                generator.GetVertices(vertices);
                preparedText = text;
                preparedSettings = settings;
                preparedRevision = revision;
            }
        }

        const int MaxImages = 6;
        readonly Material material;
        readonly Mesh mesh;
        readonly Font font;
        readonly List<Item> items = new List<Item>(192);
        readonly List<Label> labels = new List<Label>(40);
        readonly List<Vector3> positions = new List<Vector3>(1536);
        readonly List<Color32> colors = new List<Color32>(1536);
        readonly List<Vector4> uv = new List<Vector4>(1536);
        readonly List<Vector4> boxes = new List<Vector4>(1536);
        readonly List<int> indices = new List<int>(2304);
        readonly Texture[] images = new Texture[MaxImages];
        readonly int[] bindings = new int[MaxImages];
        int imageCount, labelCount, revision;
        public int Draws { get; private set; }

        internal static TideHudBatch Create(Font face)
        {
            var shader = Resources.Load<Shader>("HudArt/TideHudBatch");
            return face && face.dynamic && shader && shader.isSupported ? new TideHudBatch(shader, face) : null;
        }
        TideHudBatch(Shader shader, Font face)
        {
            font = face;
            mesh = new Mesh { name = "Tide HUD" };
            mesh.MarkDynamic();
            material = new Material(shader);
            for (int i = 0; i < MaxImages; i++) bindings[i] = Shader.PropertyToID("_Image" + i);
            Font.textureRebuilt += AtlasChanged;
        }
        void AtlasChanged(Font face)
        {
            if (face != font) return;
            revision++;
        }
        public void Dispose()
        {
            Font.textureRebuilt -= AtlasChanged;
            Object.Destroy(material);
            Object.Destroy(mesh);
        }
        public void Begin()
        {
            items.Clear();
            labelCount = Draws = 0;
        }
        public void Quad(Rect box, Texture2D image, Color tint, float radius = 0,
                         float angle = 0, Vector2 pivot = default, Rect source = default)
        {
            items.Add(new Item { box = box, image = image, tint = tint, angle = angle, pivot = pivot, source = source,
                radius = Mathf.Min(radius, Mathf.Min(box.width, box.height) * .5f) });
        }
        public void Region(Rect box,Texture2D image,Rect source,Color tint,Rect disc=default)
        {
            items.Add(new Item{box=box,image=image,source=source,tint=tint,disc=disc,radius=disc.width*.5f});
        }
        public void Text(Rect box, string value, int size, Color tint, TextAnchor anchor, float shadow, bool wrap)
        {
            if (labelCount == labels.Count) labels.Add(new Label());
            Label label = labels[labelCount++];
            label.text = value;
            label.settings = new TextGenerationSettings {
                font = font, color = Color.white, fontSize = size, textAnchor = anchor,
                scaleFactor = 1, lineSpacing = 1, pivot = new Vector2(0,1), generationExtents = box.size,
                horizontalOverflow = wrap ? HorizontalWrapMode.Wrap : HorizontalWrapMode.Overflow,
                verticalOverflow = VerticalWrapMode.Overflow
            };
            items.Add(new Item { box = box, tint = tint, shadow = shadow, label = label });
        }
        void Vertex(Vector2 point, Color32 color, Vector4 tex, Vector4 box)
        {
            positions.Add(point);
            colors.Add(color);
            uv.Add(tex);
            boxes.Add(box);
        }
        void Indices()
        {
            int i = positions.Count;
            indices.Add(i); indices.Add(i+1); indices.Add(i+2);
            indices.Add(i); indices.Add(i+2); indices.Add(i+3);
        }
        void Type(Item item, Color32 tint, float drop)
        {
            var source = item.label.vertices;
            Vector2 origin = item.box.position + new Vector2(0, drop);
            for (int i = 0; i + 3 < source.Count; i += 4)
            {
                Indices();
                for (int j = 0; j < 4; j++)
                {
                    UIVertex v = source[i+j];
                    Vertex(origin + new Vector2(v.position.x,-v.position.y), tint,
                        new Vector4(v.uv0.x,v.uv0.y,-2,0), default);
                }
            }
        }
        int Slot(Texture2D image)
        {
            if (!image) return -1;
            for (int i = 0; i < imageCount; i++) if (images[i] == image) return i;
            if (imageCount == MaxImages) Flush();
            images[imageCount] = image;
            return imageCount++;
        }
        void Shape(Item item)
        {
            float slot = Slot(item.image);
            Vector2 half = item.box.size * .5f;
            Vector2 center = item.box.center;
            float cos = Mathf.Cos(item.angle * Mathf.Deg2Rad), sin = Mathf.Sin(item.angle * Mathf.Deg2Rad);
            Indices();
            for (int j = 0; j < 4; j++)
            {
                float x = j == 1 || j == 2 ? half.x : -half.x, y = j < 2 ? -half.y : half.y;
                Vector2 point = center + new Vector2(x,y);
                if (item.angle != 0)
                {
                    Vector2 d = point - item.pivot;
                    point = item.pivot + new Vector2(cos*d.x - sin*d.y, sin*d.x + cos*d.y);
                }
                float u=x>0?1:0,v=y<0?1:0;
                if(item.source.width>0){
                    u=item.source.x+u*item.source.width;
                    v=item.source.y+v*item.source.height;
                }
                // Cropped chart layers share the same round mask, even if
                // only a sliver of a layer overlaps the compass.
                var bounds = item.disc.width > 0
                    ? new Vector4(point.x-item.disc.center.x,point.y-item.disc.center.y,item.radius,item.radius)
                    : new Vector4(x,y,half.x,half.y);
                Vertex(point, item.tint, new Vector4(u,v,slot,item.radius), bounds);
            }
        }
        void Flush()
        {
            if (positions.Count == 0) return;
            mesh.Clear();
            mesh.SetVertices(positions);
            mesh.SetColors(colors);
            mesh.SetUVs(0,uv);
            mesh.SetUVs(1,boxes);
            mesh.SetTriangles(indices,0,false);
            for (int i = 0; i < imageCount; i++) material.SetTexture(bindings[i],images[i]);
            if (!material.SetPass(0)) throw new System.InvalidOperationException("HUD pass unavailable");
            Graphics.DrawMeshNow(mesh, Matrix4x4.identity);
            Draws++;
            imageCount = 0;
            positions.Clear(); colors.Clear(); uv.Clear(); boxes.Clear(); indices.Clear();
        }
        public void Draw(Color shadow,int width,int height)
        {
            // A newly encountered character may repack the dynamic atlas. Resolve
            // every label before taking UVs to the GPU, including earlier labels.
            for (int pass = 0; pass < 3; pass++)
            {
                int before = revision;
                for (int i = 0; i < labelCount; i++) labels[i].Prepare(revision);
                if (before == revision) break;
                if (pass == 2) throw new System.InvalidOperationException("HUD font atlas unstable");
            }
            material.SetTexture("_Font",font.material.mainTexture);
            GL.PushMatrix();
            try
            {
                material.SetVector("_ToClip",new Vector4(2f/width,-2f/height,0,0));
                foreach (var item in items)
                {
                    if (item.label == null) { Shape(item); continue; }
                    if (item.shadow > 0)
                    {
                        shadow.a = item.tint.a * (.77f/255);
                        Type(item,shadow,item.shadow);
                    }
                    Type(item,item.tint,0);
                }
                Flush();
            }
            finally { GL.PopMatrix(); }
        }
    }
}
