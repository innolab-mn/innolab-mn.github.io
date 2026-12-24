# Builds project_files/family_name_xmas_tree.blend and exports public/creative/family_name_xmas_tree.glb.
# Usage: blender --background --factory-startup --python scripts/make-xmas-tree.py -- <path to a bold .ttf>
# The GLB holds the reusable parts, each at the origin in glTF Y-up:
#   Star     5-point star, outer radius 1, 0.5 deep (z -0.25..0.25): faceted front, flat back
#   Stand_plate / Stand_step / Stand_round / Stand_gift / Stand_log   bases 1 wide x 1 deep, bottom at y=0
#   Ornament bauble with a cap, 1 across
# The web page builds the name lines live and scales these parts around them.
import bpy, bmesh, math, os, sys

repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
font_file = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else None
bpy.ops.wm.read_factory_settings(use_empty=True)
os.makedirs(os.path.join(repo, "project_files"), exist_ok=True)
scene = bpy.context.scene
coll = bpy.data.collections.new("Export"); scene.collection.children.link(coll)
ref = bpy.data.collections.new("Reference names"); scene.collection.children.link(ref)


def mat(name, color, metallic=0.0, rough=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    return m


def own(o, c):
    for x in list(o.users_collection): x.objects.unlink(o)
    c.objects.link(o)


def mesh_object(name, bm, collection):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); collection.objects.link(o)
    return o


# Star: faceted front like a cut gem, flat back so it prints lying on its back.
# Back at z=-0.25, front rim at z=0.05, front apex at z=0.25 (0.5 deep in total).
bm = bmesh.new()
rim_front, rim_back = [], []
for i in range(10):
    r = 1.0 if i % 2 == 0 else 0.42
    a = math.pi / 2 + i * math.pi / 5
    x, y = r * math.cos(a), r * math.sin(a)
    rim_front.append(bm.verts.new((x, y, 0.05)))
    rim_back.append(bm.verts.new((x, y, -0.25)))
apex_front = bm.verts.new((0, 0, 0.25)); back_centre = bm.verts.new((0, 0, -0.25))
for i in range(10):
    j = (i + 1) % 10
    bm.faces.new((rim_front[i], rim_front[j], apex_front))
    bm.faces.new((rim_back[j], rim_back[i], back_centre))  # flat back, fanned from the centre
    bm.faces.new((rim_front[j], rim_front[i], rim_back[i], rim_back[j]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
star = mesh_object("Star", bm, coll)
star.data.materials.append(mat("StarGold", (1.0, 0.76, 0.05), 0.2, 0.3))
b = star.modifiers.new("Bevel", 'BEVEL'); b.width = 0.012; b.segments = 1; b.limit_method = 'ANGLE'
star.rotation_euler = (math.pi / 2, 0, 0)  # stand it up facing the Blender front view (-Y)

# Stands: each 1 wide (X) and 1 deep (Y) in Blender, sitting on z=0 so the page can drop them under the text.
wood = mat("StandWood", (0.35, 0.2, 0.1), 0.0, 0.6)


def finish_stand(o, name, bevel=0.04, segments=3):
    o.name = name; o.data.name = name
    if bevel:
        b = o.modifiers.new("Bevel", 'BEVEL'); b.width = bevel; b.segments = segments; b.limit_method = 'ANGLE'
    o.data.materials.append(wood)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle()
    return o


def box(sx, sy, sz, z):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object; own(o, coll)
    o.scale = (sx, sy, sz); o.location = (0, 0, z)
    bpy.ops.object.transform_apply(location=True, scale=True)
    return o


def join(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    return objs[0]


stands = []
# Plate: a simple rounded slab.
stands.append(finish_stand(box(1, 1, 0.22, 0.11), "Stand_plate", 0.06, 4))
# Step: plinth with a narrower step on top.
stands.append(finish_stand(join([box(1, 1, 0.22, 0.11), box(0.9, 0.78, 0.14, 0.29)]), "Stand_step", 0.05, 4))
# Round: a disc (stretched to an oval by the page to match the tree's width and depth).
bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=0.26, vertices=64, location=(0, 0, 0.13))
disc = bpy.context.active_object; own(disc, coll)
stands.append(finish_stand(disc, "Stand_round", 0.05, 4))
# Gift: a present box with a ribbon cross and a bow on the front.
gift = join([box(1, 1, 0.42, 0.21), box(1.02, 0.12, 0.43, 0.21), box(0.12, 1.02, 0.43, 0.21), box(0.3, 0.06, 0.1, 0.36)])
stands.append(finish_stand(gift, "Stand_gift", 0.02, 2))
# Log: a split log lying on its flat side, with rings on the ends.
bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=1, vertices=48, rotation=(0, math.pi / 2, 0), location=(0, 0, 0))
log = bpy.context.active_object; own(log, coll)
log.scale = (1, 1, 0.55); bpy.ops.object.transform_apply(scale=True)
bm = bmesh.new(); bm.from_mesh(log.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=True)
bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
bm.to_mesh(log.data); bm.free()
stands.append(finish_stand(log, "Stand_log", 0.02, 2))

# Ornament: bauble 1 across with a small metal cap.
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, segments=32, ring_count=16)
ball = bpy.context.active_object; own(ball, coll)
bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_cylinder_add(radius=0.14, depth=0.16, vertices=16, location=(0, 0, 0.5))
cap = bpy.context.active_object; own(cap, coll)
ball.data.materials.append(mat("OrnamentRed", (0.8, 0.05, 0.08), 0.6, 0.2))
cap.data.materials.append(mat("OrnamentCap", (0.85, 0.85, 0.85), 1.0, 0.25))
bpy.ops.object.select_all(action='DESELECT'); ball.select_set(True); cap.select_set(True)
bpy.context.view_layer.objects.active = ball
bpy.ops.object.join()
ball.name = "Ornament"; ball.data.name = "Ornament"

# Reference layout (not exported): what the page builds live from the customer's names.
green = mat("NameGreen", (0.07, 0.45, 0.18), 0.0, 0.45)
red = mat("NameRed", (0.75, 0.08, 0.08), 0.0, 0.45)
font = bpy.data.fonts.load(font_file) if font_file else None
names = ["ЭЭЖ", "ААВ", "БОЛОР", "МӨНХЗУЛ", "ТЭМҮҮЛЭН"]
z = -1.25


def line(body, size, name, material):
    global z
    bpy.ops.object.text_add()
    t = bpy.context.active_object; t.name = name; own(t, ref)
    t.data.body = body
    if font: t.data.font = font
    t.data.align_x = 'CENTER'; t.data.align_y = 'TOP'; t.data.space_character = 0.95
    t.data.extrude = 0.25; t.data.bevel_depth = 0.02; t.data.size = size
    t.rotation_euler = (math.pi / 2, 0, 0); t.location = (0, 0, z); z -= size * 0.72
    t.data.materials.append(material)


for i, n in enumerate(names):
    line(n, 1.0 + i * 0.3, f"Name_{i + 1}", red if i % 2 == 0 else green)
line("2027", 1.9, "Year", red)

cam_data = bpy.data.cameras.new("Camera"); cam = bpy.data.objects.new("Camera", cam_data); scene.collection.objects.link(cam)
cam.location = (0, -24, -3.5); cam.rotation_euler = (math.pi / 2, 0, 0); scene.camera = cam
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", 'SUN')); scene.collection.objects.link(sun)
sun.rotation_euler = (math.radians(50), 0, math.radians(30))
# Lay the parts out beside the reference names for viewing in the .blend.
star.location = (0, 0, 0); ball.location = (4.5, 0, -2.5)
for i, st in enumerate(stands):
    st.location = ((i - 2) * 3.2, 4, z - 1.2); st.scale = (2.6, 1.4, 1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(repo, "project_files", "family_name_xmas_tree.blend"))

# GLB: only the reusable parts, each at the origin and unit-sized.
ball.location = (0, 0, 0)
for st in stands:
    st.location = (0, 0, 0); st.scale = (1, 1, 1)
bpy.ops.object.select_all(action='DESELECT')
for o in coll.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(repo, "public", "creative", "family_name_xmas_tree.glb"),
                          export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
print("DONE", sorted(o.name for o in coll.objects))
