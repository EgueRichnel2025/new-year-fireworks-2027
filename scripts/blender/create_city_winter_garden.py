"""Build a snowy urban public garden that sits in front of the existing Cosmos city-night photograph.

Run with:
  blender --background --python scripts/blender/create_city_winter_garden.py

Coordinates: Z is depth in the garden, Y is up. The scene is authored in Blender
and exported as glTF 2.0; animation, ignition and camera choreography live in Three.js.
"""
from __future__ import annotations
import bpy, math, random, os
from mathutils import Vector
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets" / "3d"
TEXTURES = OUT / "textures"
OUT.mkdir(parents=True, exist_ok=True)
random.seed(2027)

# ---------- clean scene ----------
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for datablocks in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
    for item in list(datablocks):
        if item.users == 0:
            datablocks.remove(item)

# ---------- physically based materials ----------
def principled(name, color, roughness=0.8, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    return mat

snow = principled('Snow | fine cold powder', (0.78, 0.86, 0.94), 0.94)
if (TEXTURES / 'snow-albedo.jpg').exists():
    nodes = snow.node_tree.nodes; links = snow.node_tree.links
    tex = nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(str(TEXTURES / 'snow-albedo.jpg'), check_existing=True)
    tex.image.pack(); tex.label = 'Subtle snow grain and blue shadow variation'
    links.new(tex.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])
    normal_img = nodes.new('ShaderNodeTexImage'); normal_img.image = bpy.data.images.load(str(TEXTURES / 'snow-normal.png'), check_existing=True)
    normal_img.image.pack(); normal_img.image.colorspace_settings.name = 'Non-Color'
    normal = nodes.new('ShaderNodeNormalMap'); normal.inputs['Strength'].default_value = 0.28
    links.new(normal_img.outputs['Color'], normal.inputs['Color'])
    links.new(normal.outputs['Normal'], nodes.get('Principled BSDF').inputs['Normal'])
snow_crest = principled('Snow | wind-polished crests', (0.91, 0.96, 1.0), 0.78)
ice_shadow = principled('Snow | blue compacted shadow', (0.47, 0.60, 0.72), 0.86)
winter_lawn = principled('Park lawn | dormant deep green', (0.034, 0.092, 0.052), 0.96)
park_soil = principled('Park soil | dark winter earth', (0.085, 0.078, 0.066), 0.98)
grass_mats = [
    principled('Grass | deep dormant green', (0.025, 0.105, 0.061), 0.94),
    principled('Grass | winter olive', (0.095, 0.205, 0.105), 0.92),
    principled('Grass | frost-coated tips', (0.61, 0.76, 0.76), 0.68),
]
bark = principled('Conifer | dark bark', (0.075, 0.064, 0.053), 0.96)
needles = principled('Conifer | deep blue spruce', (0.025, 0.135, 0.073), 0.92)
needle_snow = principled('Conifer | snow on branches', (0.74, 0.84, 0.91), 0.88)
rocket_wraps = [
    principled('Rocket wrap | festive oxblood red', (0.39, 0.035, 0.045), 0.56, 0.08),
    principled('Rocket wrap | midnight cobalt blue', (0.025, 0.105, 0.30), 0.52, 0.10),
    principled('Rocket wrap | deep emerald green', (0.025, 0.22, 0.105), 0.58, 0.06),
    principled('Rocket wrap | royal violet', (0.19, 0.045, 0.27), 0.54, 0.08),
]
rocket_foil = principled('Rocket details | warm stamped gold foil', (0.72, 0.39, 0.10), 0.32, 0.68)
rocket_label = principled('Rocket details | dark printed label panel', (0.025, 0.035, 0.052), 0.72, 0.12)
rocket_stick = principled('Rocket stabilizer | natural birch wood', (0.36, 0.205, 0.105), 0.91)
rocket_fin = principled('Rocket stabilizer | charcoal paper fins', (0.055, 0.065, 0.073), 0.76)
metal = principled('Park ironwork | dark brushed steel', (0.13, 0.17, 0.20), 0.48, 0.68)

# ---------- terrain ----------
def terrain_height(x, z):
    waves = 0.15 * math.sin(x * 0.34 + z * 0.18) + 0.095 * math.sin(z * 0.53 - x * 0.17)
    waves += 0.052 * math.sin(x * 1.12 + z * 0.91) * math.sin(z * 0.72)
    # Long, low wind-sculpted drifts; never perfect circular mounds.
    for cx, cz, sx, sz, amp in [(-7, 1.0, 4.0, 2.6, .20), (5.8, -2.0, 3.5, 2.2, .16),
                                (0, -7.5, 6.0, 2.4, .19), (-3.0, 6.0, 4.0, 2.0, .12)]:
        waves += amp * math.exp(-(((x-cx)/sx)**2 + ((z-cz)/sz)**2) * 1.4)
    return waves

nx, nz = 121, 117
terrain_x_min, terrain_x_max = -30.0, 30.0
terrain_z_min, terrain_z_max = -17.0, 17.0
verts, faces = [], []
for iz in range(nz):
    z = terrain_z_min + (terrain_z_max - terrain_z_min) * iz / (nz - 1)
    for ix in range(nx):
        x = terrain_x_min + (terrain_x_max - terrain_x_min) * ix / (nx - 1)
        verts.append((x, terrain_height(x, z), z))
for iz in range(nz - 1):
    for ix in range(nx - 1):
        a = iz * nx + ix
        faces.append((a, a + nx, a + nx + 1, a + 1))
mesh = bpy.data.meshes.new('SnowField_TerrainMesh'); mesh.from_pydata(verts, [], faces); mesh.update()
uv_layer = mesh.uv_layers.new(name='UVMap')
for poly in mesh.polygons:
    for loop_index in poly.loop_indices:
        vx, vy, vz = mesh.vertices[mesh.loops[loop_index].vertex_index].co
        uv_layer.data[loop_index].uv = ((vx - terrain_x_min) / (terrain_x_max - terrain_x_min), (vz - terrain_z_min) / (terrain_z_max - terrain_z_min))
terrain = bpy.data.objects.new('SnowField_RollingSnow', mesh); bpy.context.collection.objects.link(terrain)
terrain.data.materials.append(snow)
for poly in mesh.polygons:
    poly.use_smooth = True

# The park is snow-covered in the reference images: no tall repeated grass blades.
blade_count = 0

def park_path_center(z):
    t = (10.5 - z) / 20.0
    return -0.48 + 1.05 * math.sin(t * math.pi * 1.15) - .28 * t

def park_path_clearance(x, z):
    return abs(x - park_path_center(z)) < 1.72 and -10.8 < z < 16.4

# ---------- drift pillows, scattered snow clods, small icy stones ----------
drift_objects = []
crystal_objects = []
def uv_sphere(name, loc, scale, material, segments=16, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1, location=loc)
    obj = bpy.context.object; obj.name = name; obj.scale = scale; obj.data.materials.append(material)
    for face in obj.data.polygons: face.use_smooth = True
    return obj

# A few shallow snow pillows blend into the surface instead of reading as separate pebbles.
for i in range(34):
    x = random.uniform(-20.5, 20.5); z = random.uniform(-16.0, 14.0)
    if park_path_clearance(x, z): continue
    y = terrain_height(x, z) - random.uniform(.012, .03)
    sx = random.uniform(.32, .98); sz = random.uniform(.18, .58); sy = random.uniform(.065, .105)
    mat = snow
    drift_objects.append(uv_sphere('WindDrift_Snow_%03d' % i, (x,y,z), (sx,sy,sz), mat, 14, 7))

for i in range(54):
    x = random.uniform(-21.0,21.0); z = random.uniform(-16.2,14.2)
    if park_path_clearance(x,z): continue
    y = terrain_height(x,z) + random.uniform(.04,.1)
    radius = random.uniform(.010,.026)
    crystal_objects.append(uv_sphere('SnowCrystals_%03d' % i, (x,y-radius*.35,z), (radius*1.3,radius*.45,radius), snow, 8, 5))

# ---------- distant conifers for depth and a believable garden edge ----------
def cone_mesh(name, loc, radius1, radius2, depth, material, vertices=9):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2, depth=depth, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(material)
    obj.rotation_euler[0] = -math.pi * 0.5  # Blender primitive Z-axis -> authored Y-up.
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj

tree_trunk_vertices, tree_trunk_faces = [], []
tree_branch_vertices, tree_branch_faces = [], []
tree_snow_vertices, tree_snow_faces = [], []

def append_tapered_segment(vertices, faces, start, end, radius_start, radius_end, sides=7):
    """Append one capped tapered branch directly into a shared mesh buffer."""
    start, end = Vector(start), Vector(end)
    axis = (end - start).normalized()
    helper = Vector((0, 1, 0))
    if abs(axis.dot(helper)) > .92:
        helper = Vector((1, 0, 0))
    u = axis.cross(helper).normalized()
    v = axis.cross(u).normalized()
    base = len(vertices)
    for center, radius in ((start, radius_start), (end, radius_end)):
        for side in range(sides):
            angle = math.tau * side / sides
            point = center + u * (math.cos(angle) * radius) + v * (math.sin(angle) * radius)
            vertices.append(tuple(point))
    faces.append(tuple(base + side for side in reversed(range(sides))))
    faces.append(tuple(base + sides + side for side in range(sides)))
    for side in range(sides):
        nxt = (side + 1) % sides
        faces.append((base + side, base + nxt, base + sides + nxt, base + sides + side))

def create_joined_mesh(name, vertices, faces, material, smooth=True):
    if not vertices or not faces:
        return None
    mesh = bpy.data.meshes.new(name + '_Mesh')
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(material)
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
    return obj

def make_conifer(index, x, z, height, lean=0.0):
    ground = terrain_height(x, z)
    trunk_bottom = Vector((x, ground + .025, z))
    trunk_top = Vector((x + lean * height, ground + height * .92, z))
    append_tapered_segment(tree_trunk_vertices, tree_trunk_faces,
                           trunk_bottom, trunk_top, .13, .038, 9)
    # Seven irregular whorls of primary limbs, with two fine secondary sprigs per limb.
    levels = 6
    for tier in range(levels):
        t = .19 + tier * .125
        branch_length = height * (.33 - tier * .036)
        count = 6 if tier < 4 else 5
        for branch_index in range(count):
            angle = branch_index / count * math.tau + tier * .39 + random.uniform(-.15, .15)
            radial = Vector((math.cos(angle), 0, math.sin(angle)))
            origin = Vector((x + lean * height * t, ground + height * t, z))
            drop = random.uniform(.12, .24)
            direction = Vector((radial.x, -drop, radial.z)).normalized()
            length = branch_length * random.uniform(.83, 1.13)
            tip = origin + direction * length
            append_tapered_segment(tree_branch_vertices, tree_branch_faces,
                                   origin, tip, .092 * (1 - tier * .035), .011, 7)
            # Side sprays make each tier look layered rather than like one cone frustum.
            for twig_index, fraction in enumerate((.48, .79)):
                twig_origin = origin.lerp(tip, fraction)
                sign = -1 if twig_index == 0 else 1
                side_angle = angle + sign * random.uniform(.38, .68)
                twig_radial = Vector((math.cos(side_angle), 0, math.sin(side_angle)))
                twig_direction = Vector((twig_radial.x, random.uniform(-.12, -.02), twig_radial.z)).normalized()
                twig_length = length * random.uniform(.24, .34)
                twig_tip = twig_origin + twig_direction * twig_length
                append_tapered_segment(tree_branch_vertices, tree_branch_faces,
                                       twig_origin, twig_tip, .038, .004, 6)
                # Dense short needle sprays around each limb make the crown read as a spruce,
                # not as a bare wooden skeleton. All needles share one GPU mesh.
                for needle_fraction in (.24, .56, .86):
                    needle_base = origin.lerp(tip, needle_fraction)
                    for needle_index in range(4):
                        needle_angle = angle + needle_index * (math.tau / 4) + random.uniform(-.22, .22)
                        needle_radial = Vector((math.cos(needle_angle), 0, math.sin(needle_angle)))
                        needle_direction = Vector((needle_radial.x, random.uniform(-.10, .34), needle_radial.z)).normalized()
                        needle_length = height * random.uniform(.062, .092)
                        needle_tip = needle_base + needle_direction * needle_length
                        append_tapered_segment(tree_branch_vertices, tree_branch_faces,
                                               needle_base, needle_tip, .033, .0028, 6)
                        if random.random() < (.10 if tier > 2 else .035):
                            frost_start = needle_base.lerp(needle_tip, .42) + Vector((0,.012,0))
                            frost_end = needle_base.lerp(needle_tip, .94) + Vector((0,.012,0))
                            append_tapered_segment(tree_snow_vertices, tree_snow_faces,
                                                   frost_start, frost_end, .012, .0009, 6)
                # Sparse snow rests along the upper surface of some sprays.
                if random.random() < (.34 if tier >= 2 else .12):
                    offset = Vector((0, .018, 0))
                    cap_start = twig_origin.lerp(twig_tip, .38) + offset
                    cap_end = twig_origin.lerp(twig_tip, .88) + offset
                    append_tapered_segment(tree_snow_vertices, tree_snow_faces,
                                           cap_start, cap_end, .0105, .0008, 6)
            # A few broad snowy cuffs on the upper branch side catch the moonlight.
            if random.random() < (.11 if tier >= 3 else .04):
                offset = Vector((0, .028, 0))
                cap_start = origin.lerp(tip, .65) + offset
                cap_end = origin.lerp(tip, .96) + offset
                append_tapered_segment(tree_snow_vertices, tree_snow_faces,
                                       cap_start, cap_end, .017, .001, 6)

# Deciduous winter trees are authored below with dense branching and visible snow deposits.
# The previous thin conifer skeletons are intentionally omitted.
# Join repeated scatter objects into a handful of meshes to keep WebGL draw calls modest.
def join_group(objects, name):
    objects=[obj for obj in objects if obj and obj.name in bpy.context.scene.objects]
    if len(objects)<2: return objects[0] if objects else None
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects: obj.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.join()
    objects[0].name=name
    return objects[0]

join_group(drift_objects, 'SnowDrifts_Joined')
join_group(crystal_objects, 'SnowCrystals_Joined')


# ---------- urban park architecture: stone path, benches, lighting and planted borders ----------
path_vertices, path_faces, path_material_indices = [], [], []
path_materials = [
    principled('Path pavers | blue-grey granite', (.20,.245,.27), .88),
    principled('Path pavers | warm basalt', (.26,.245,.22), .9),
    principled('Path pavers | pale frost stone', (.39,.43,.45), .92),
    principled('Path joints | dark compacted grit', (.055,.066,.067), 1.0),
]

# A softly winding promenade made from broad, irregular rectangular granite slabs.
# The long, flat faces read as flagstones rather than round pebbles or small setts.
cobble_vertices, cobble_faces, cobble_material_ids = [], [], []
cobble_materials = [
    principled('Promenade | weathered blue-grey granite', (.20,.235,.255), .94),
    principled('Promenade | charcoal slate', (.135,.155,.17), .96),
    principled('Promenade | pale frost granite', (.30,.33,.35), .95),
    principled('Promenade | muted warm stone', (.235,.218,.198), .95),
]
for mat in cobble_materials:
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 8.5
    noise.inputs['Detail'].default_value = 3.2
    noise.inputs['Roughness'].default_value = .72
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .13
    bump.inputs['Distance'].default_value = .022
    links.new(noise.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
random.seed(2027)
for row in range(30):
    z = 15.1 - row * .93
    center = park_path_center(z)
    stagger = (row % 2) * .34
    for col in range(6):
        x = center + (col - 2.5) * .71 + stagger + random.uniform(-.065,.065)
        zz = z + random.uniform(-.075,.075)
        ground = terrain_height(x,zz)
        half_x = random.uniform(.315,.365)
        half_z = random.uniform(.385,.455)
        angle0 = random.uniform(-.075,.075)
        material_id = random.choices(range(4), weights=(5,2,2,1))[0]
        # Eight chamfered corners preserve a rectangular slab silhouette.
        corners = [
            (-.78,-1.00), (.78,-1.00), (1.00,-.76), (1.00,.76),
            (.78,1.00), (-.78,1.00), (-1.00,.76), (-1.00,-.76)
        ]
        rings = []
        for ring_id,(vertical,radial) in enumerate(((-.015,1.0),(.018,.985),(.045,.94))):
            ring = []
            for cx,cz in corners:
                jitter = random.uniform(.965,1.035)
                px = x + (cx * half_x * radial * jitter) * math.cos(angle0) - (cz * half_z * radial * jitter) * math.sin(angle0)
                pz = zz + (cx * half_x * radial * jitter) * math.sin(angle0) + (cz * half_z * radial * jitter) * math.cos(angle0)
                py = ground + vertical + (random.uniform(-.002,.002) if ring_id == 2 else 0)
                ring.append(len(cobble_vertices))
                cobble_vertices.append((px,py,pz))
            rings.append(ring)
        for ring_id in range(2):
            low, high = rings[ring_id], rings[ring_id+1]
            for k in range(8):
                kn = (k+1)%8
                cobble_faces.append((low[k], high[k], high[kn], low[kn]))
                cobble_material_ids.append(material_id)
        top_center = len(cobble_vertices)
        cobble_vertices.append((x,ground+.047,zz))
        for k in range(8):
            kn=(k+1)%8
            cobble_faces.append((top_center,rings[2][kn],rings[2][k]))
            cobble_material_ids.append(material_id)
        bottom_center = len(cobble_vertices)
        cobble_vertices.append((x,ground-.015,zz))
        for k in range(8):
            kn=(k+1)%8
            cobble_faces.append((bottom_center,rings[0][k],rings[0][kn]))
            cobble_material_ids.append(material_id)

cobble_mesh = bpy.data.meshes.new('Irregular stone setts mesh')
cobble_mesh.from_pydata(cobble_vertices, [], cobble_faces)
cobble_mesh.materials.clear()
for mat in cobble_materials:
    cobble_mesh.materials.append(mat)
cobble_mesh.update()
for polygon,material_id in zip(cobble_mesh.polygons,cobble_material_ids):
    polygon.material_index = material_id
    polygon.use_smooth = False
cobble_object = bpy.data.objects.new('Park_Promenade_Hand_Laid_Irregular_Stone_Setts',cobble_mesh)
bpy.context.collection.objects.link(cobble_object)

# Furniture meshes are assembled by material to avoid hundreds of draw calls.
wood=bpy.data.materials.new('Park benches | weathered dark oak');wood.diffuse_color=(.19,.105,.055,1);wood.use_nodes=True
wood_nodes=wood.node_tree.nodes;wood_links=wood.node_tree.links
wood_bsdf=wood_nodes.get('Principled BSDF')
# glTF has no exportable Noise node fallback: keep the PBR base a warm oak brown.
wood_bsdf.inputs['Base Color'].default_value=(.19,.105,.055,1)
wood_bsdf.inputs['Roughness'].default_value=.76
wood_noise=wood_nodes.new('ShaderNodeTexNoise')
wood_noise.inputs['Scale'].default_value=7.5
wood_noise.inputs['Detail'].default_value=3.2
wood_noise.inputs['Roughness'].default_value=.68
wood_noise.inputs['Distortion'].default_value=.22
wood_ramp=wood_nodes.new('ShaderNodeValToRGB')
wood_ramp.color_ramp.elements[0].position=.22
wood_ramp.color_ramp.elements[0].color=(.055,.022,.009,1)
wood_ramp.color_ramp.elements[1].position=.78
wood_ramp.color_ramp.elements[1].color=(.29,.145,.065,1)
wood_links.new(wood_noise.outputs['Fac'],wood_ramp.inputs['Fac'])
# Keep the Principled base color unlinked so glTF writes its brown baseColorFactor.
wood_bump=wood_nodes.new('ShaderNodeBump')
wood_bump.inputs['Strength'].default_value=.12
wood_bump.inputs['Distance'].default_value=.012
wood_links.new(wood_noise.outputs['Fac'],wood_bump.inputs['Height'])
wood_links.new(wood_bump.outputs['Normal'],wood_bsdf.inputs['Normal'])
bench_metal=principled('Park furniture | black powder-coated steel',(.035,.047,.052),.52,.68)
bench_snow=principled('Park furniture | fresh snow on timber',(.84,.9,.95),.72)
metal_props=[];wood_props=[];snow_props=[]

def append_box_group(collection, name, location, dimensions, rotation_z=0.0, material=None, bevel=.025):
    bpy.ops.mesh.primitive_cube_add(size=1,location=location)
    obj=bpy.context.object;obj.name=name;obj.dimensions=dimensions;obj.rotation_euler[2]=rotation_z
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if material:obj.data.materials.append(material)
    if bevel>0:
        mod=obj.modifiers.new('Soft outdoor edges','BEVEL');mod.width=bevel;mod.segments=2
        obj.modifiers.new('Weighted outdoor normals','WEIGHTED_NORMAL')
        bpy.ops.object.modifier_apply(modifier=mod.name)
        for m in list(obj.modifiers):
            if m.type=='WEIGHTED_NORMAL':bpy.ops.object.modifier_apply(modifier=m.name)
    collection.append(obj);return obj


bench_frame_vertices, bench_frame_faces = [], []

def append_bench_plank(collection,name,location,dimensions,yaw=0.0,tilt_x=0.0,bevel=.012,material=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=location)
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=dimensions
    obj.rotation_euler=(tilt_x,yaw,0.0)
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    if material: obj.data.materials.append(material)
    if bevel>0:
        mod=obj.modifiers.new('Rounded timber edges','BEVEL')
        mod.width=bevel
        mod.segments=3
        bpy.ops.object.modifier_apply(modifier=mod.name)
        normal=obj.modifiers.new('Timber weighted normals','WEIGHTED_NORMAL')
        bpy.ops.object.modifier_apply(modifier=normal.name)
    collection.append(obj)
    return obj

def add_bench_bolt(name,location):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.014,location=location)
    bolt=bpy.context.object
    bolt.name=name
    bolt.scale=(1.0,.82,.72)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bolt.data.materials.append(bench_metal)
    for face in bolt.data.polygons: face.use_smooth=True
    metal_props.append(bolt)


def make_bench(index,x,z,angle):
    y=terrain_height(x,z)

    def point(u,height,depth):
        # Local X runs along the bench; local Z runs from the front to the back.
        return (
            x + u*math.cos(angle) + depth*math.sin(angle),
            y + height,
            z - u*math.sin(angle) + depth*math.cos(angle),
        )

    def iron(start,end,radius=.036,tip=None):
        end_radius = radius if tip is None else tip
        append_tapered_segment(
            bench_frame_vertices, bench_frame_faces,
            point(*start), point(*end), radius, end_radius, 10
        )

    # Two substantial cast-iron end frames: splayed feet, seat rails and rear uprights.
    for side in (-1,1):
        u=side*.74
        iron((u,.035,.22),(u,.44,.15),.046,.040)       # front leg
        iron((u,.035,-.35),(u,.44,-.15),.046,.040)     # rear leg
        iron((u,.43,.17),(u,.43,-.20),.043,.038)       # seat cradle
        iron((u,.40,-.15),(u,1.045,-.32),.046,.036)   # inclined back upright
        iron((u,.16,.15),(u,.57,-.10),.032,.030)      # cast diagonal brace
        iron((u,.57,-.10),(u,.23,-.29),.026,.024)     # decorative return brace

        # Proper armrest posts and a continuous metal armrest rail.
        iron((u,.43,.12),(u,.675,.12),.034,.032)
        iron((u,.59,-.20),(u,.675,-.22),.032,.030)
        iron((u,.675,.13),(u,.675,-.24),.037,.034)

    # Cross-members tie both end frames together beneath the seat and backrest.
    iron((-.74,.405,.14),(.74,.405,.14),.032)
    iron((-.74,.405,-.16),(.74,.405,-.16),.032)
    iron((-.74,.55,-.205),(.74,.55,-.205),.026)
    iron((-.74,.985,-.315),(.74,.985,-.315),.026)

    # Four low feet pads stop the cast legs looking like floating rods.
    for side in (-1,1):
        for depth in (-.35,.22):
            cx,cy,cz=point(side*.74,.025,depth)
            append_bench_plank(
                metal_props,f'Bench_{index:02d}_cast_foot_{side}_{depth}',
                (cx,cy,cz),(.16,.045,.095),yaw=angle,bevel=.018,material=bench_metal
            )

    # Five substantial seat slats with small, even gaps and eased timber edges.
    seat_depths=[-.172,-.086,0.0,.086,.172]
    for slat,depth in enumerate(seat_depths,1):
        append_bench_plank(
            wood_props,f'Bench_{index:02d}_Seat_Slat_{slat:02d}',
            point(0,.462,depth),(1.78,.045,.068),
            yaw=angle,bevel=.012,material=wood
        )
        for side in (-1,1):
            add_bench_bolt(
                f'Bench_{index:02d}_Seat_Bolt_{slat:02d}_{side:+d}',
                point(side*.79,.487,depth)
            )

    # Five horizontal back slats follow a real 12-degree rearward recline.
    back_angle=math.radians(12)
    for slat in range(5):
        height=.59+slat*.092
        depth=-.17-(height-.54)*math.tan(back_angle)
        append_bench_plank(
            wood_props,f'Bench_{index:02d}_Back_Slat_{slat+1:02d}',
            point(0,height,depth),(1.78,.073,.036),
            yaw=angle,tilt_x=-back_angle,bevel=.011,material=wood
        )
        for side in (-1,1):
            add_bench_bolt(
                f'Bench_{index:02d}_Back_Bolt_{slat+1:02d}_{side:+d}',
                point(side*.79,height,depth+.021)
            )

    # Separate oak arm caps sit on the iron rails at a natural resting height.
    for side in (-1,1):
        append_bench_plank(
            wood_props,f'Bench_{index:02d}_Oak_Armrest_{side:+d}',
            point(side*.79,.69,-.045),(.115,.052,.35),
            yaw=angle,bevel=.018,material=wood
        )

    # Only a little windblown snow remains on selected seat boards.
    for patch_index,(depth,along,length) in enumerate(((-.086,-.48,.36),(.086,.43,.30)),1):
        append_bench_plank(
            snow_props,f'Bench_{index:02d}_Seat_Snow_Patch_{patch_index}',
            point(along,.489,depth),(length,.008,.026),
            yaw=angle,bevel=.012,material=bench_snow
        )


for i,(x,z,angle) in enumerate([(-4.9,3.7,.10),(4.9,3.0,-.13),(-5.1,-4.2,.18),(5.0,-5.0,-.16)],1):
    make_bench(i,x,z,angle)

# All cast-iron bench frames share one mesh and one material draw call.
metal_props.append(create_joined_mesh('Park_Benches_Cast_Iron_Frames', bench_frame_vertices, bench_frame_faces, bench_metal, True))

# Park lamps: tapered dark posts, curved arms, glowing glass lanterns and warm marker meshes.
lamp_black=principled('Park lamps | aged black iron',(.027,.038,.045),.47,.78)
lamp_glass=bpy.data.materials.new('Park lamps | warm opal glass');lamp_glass.diffuse_color=(1,.61,.28,1);lamp_glass.use_nodes=True
lamp_bsdf=lamp_glass.node_tree.nodes.get('Principled BSDF');lamp_bsdf.inputs['Base Color'].default_value=(1,.56,.23,1);lamp_bsdf.inputs['Emission Color'].default_value=(1,.37,.09,1);lamp_bsdf.inputs['Emission Strength'].default_value=3.2;lamp_bsdf.inputs['Roughness'].default_value=.3
lamp_markers=[]

def make_lamp(index,x,z):
    y=terrain_height(x,z)
    bpy.ops.mesh.primitive_cone_add(vertices=20,radius1=.105,radius2=.047,depth=4.05,location=(x,y+2.025,z))
    post=bpy.context.object;post.name=f'ParkLamp_{index:02d}_iron_post';post.data.materials.append(lamp_black);post.rotation_euler[0]=-math.pi*.5;metal_props.append(post)
    bpy.ops.mesh.primitive_torus_add(major_radius=.10,minor_radius=.024,major_segments=24,minor_segments=8,location=(x,y+3.82,z))
    collar=bpy.context.object;collar.name=f'ParkLamp_{index:02d}_collar';collar.data.materials.append(lamp_black);collar.rotation_euler[0]=-math.pi*.5;metal_props.append(collar)

    # Lower plinth and four slender cast-iron corner uprights.
    append_box_group(metal_props,f'ParkLamp_{index:02d}_lantern_base',(x,y+3.80,z),(.39,.10,.39),0,lamp_black,.035)
    for dx in (-.145,.145):
        for dz in (-.145,.145):
            append_box_group(metal_props,f'ParkLamp_{index:02d}_lantern_corner_{dx}_{dz}',
                             (x+dx,y+4.015,z+dz),(.028,.36,.028),0,lamp_black,.009)
    # Warm opal enclosure with real depth and a restrained emissive surface.
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y+4.015,z))
    glow=bpy.context.object;glow.name=f'ParkLampGlow_{index:02d}';glow.dimensions=(.255,.315,.255)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    glow.data.materials.append(lamp_glass)
    bevel=glow.modifiers.new('Soft opal lantern corners','BEVEL');bevel.width=.035;bevel.segments=3
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    for face in glow.data.polygons: face.use_smooth=True
    lamp_markers.append(glow)

    # Four horizontal frame rails and a small pitched metal roof.
    append_box_group(metal_props,f'ParkLamp_{index:02d}_upper_frame',(x,y+4.205,z),(.37,.035,.37),0,lamp_black,.014)
    append_box_group(metal_props,f'ParkLamp_{index:02d}_lower_frame',(x,y+3.825,z),(.36,.035,.36),0,lamp_black,.014)
    bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=.31,radius2=.075,depth=.22,location=(x,y+4.335,z))
    roof=bpy.context.object;roof.name=f'ParkLamp_{index:02d}_pyramid_roof';roof.rotation_euler[0]=-math.pi*.5;roof.data.materials.append(lamp_black);metal_props.append(roof)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.055,location=(x,y+4.48,z))
    finial=bpy.context.object;finial.name=f'ParkLamp_{index:02d}_finial';finial.scale=(.72,1.0,.72);finial.data.materials.append(lamp_black);metal_props.append(finial)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.145,location=(x,y+.055,z))
    foot=bpy.context.object;foot.name=f'ParkLamp_{index:02d}_stone_base';foot.scale=(1,.32,1);foot.data.materials.append(path_materials[0]);metal_props.append(foot)

for i,(x,z) in enumerate([(-5.8,8.1),(5.8,4.6),(-5.8,1.0),(5.8,-2.7),(-5.8,-6.3),(5.8,-9.7)],1):
    make_lamp(i,x,z)

# No artificial green shrub clumps: tree bases meet the snow naturally.

# Mature deciduous park trees: curved trunks, irregular primary limbs, secondary forks and fine twigs.
# Accumulated snow is modeled as overlapping, elongated deposits along upper branch surfaces.
trunk_vertices=[]; trunk_faces=[]
branch_vertices=[]; branch_faces=[]
branch_snow_vertices=[]; branch_snow_faces=[]
deciduous_bark = principled('Park trees | textured silver-brown bark', (.115,.095,.078), .93)
snow_on_branches = principled('Park trees | settled powder on branches', (.88,.93,.98), .82)

def append_snow_lobe(vertices, faces, center, axis, length, width, thickness):
    axis = Vector(axis).normalized()
    world_up = Vector((0,1,0))
    side = axis.cross(world_up)
    if side.length < .001:
        side = Vector((1,0,0))
    side.normalize()
    vertical = side.cross(axis).normalized()
    base = len(vertices)
    rings, segments = 5, 8
    for ring in range(rings+1):
        latitude = -math.pi/2 + math.pi*ring/rings
        cr, sr = math.cos(latitude), math.sin(latitude)
        for seg in range(segments):
            angle = math.tau*seg/segments
            point = (Vector(center)
                     + axis*(math.cos(angle)*cr*length)
                     + side*(math.sin(angle)*cr*width)
                     + vertical*(sr*thickness))
            vertices.append(tuple(point))
    for ring in range(rings):
        for seg in range(segments):
            a = base + ring*segments + seg
            b = base + ring*segments + (seg+1)%segments
            c = b + segments
            d = a + segments
            faces.append((a,d,c,b))

def make_deciduous(index,x,z,height):
    ground = terrain_height(x,z)
    sway_x = random.uniform(-.32,.32)
    root = Vector((x,ground+.02,z))
    points = [root]
    for step in range(1,7):
        t = step/6
        points.append(Vector((x+sway_x*t*t + random.uniform(-.035,.035),
                              ground+height*t,
                              z+random.uniform(-.035,.035))))
    for step in range(6):
        r0 = .22*(1-step/7)**1.2
        r1 = .22*(1-(step+1)/7)**1.2
        append_tapered_segment(trunk_vertices,trunk_faces,points[step],points[step+1],r0,r1,10)

    branch_total = 0
    for tier,t in enumerate((.23,.33,.44,.55,.66,.77,.88,.95)):
        origin_base = points[min(5,int(t*6))]
        count = random.randint(6,8)
        for b in range(count):
            angle = b/count*math.tau + tier*.37 + random.uniform(-.22,.22)
            radial = Vector((math.cos(angle),0,math.sin(angle)))
            start_point = origin_base + Vector((random.uniform(-.09,.09),0,random.uniform(-.09,.09)))
            branch_length = height*random.uniform(.24,.39)*(1-tier*.035)
            rise = height*random.uniform(.15,.27)
            tip = start_point + Vector((radial.x*branch_length,
                                        rise,
                                        radial.z*branch_length))
            append_tapered_segment(branch_vertices,branch_faces,start_point,tip,
                                   random.uniform(.095,.135),.014,9)
            branch_total += 1

            # Snow shelves on the broad upper side of the main limb.
            for fraction in (.27,.48,.68,.87):
                p = start_point.lerp(tip,fraction) + Vector((0,random.uniform(.055,.10),0))
                append_snow_lobe(branch_snow_vertices,branch_snow_faces,p,tip-start_point,
                                 random.uniform(.25,.38),random.uniform(.13,.18),
                                 random.uniform(.075,.115))

            # Secondary forks are deliberately asymmetric, with a slight upward reach.
            for sub in range(3):
                fraction = (.29,.58,.83)[sub]
                fork = start_point.lerp(tip,fraction)
                sign = -1 if (sub+b+tier)%2 else 1
                fork_angle = angle + sign*random.uniform(.48,1.02)
                fork_len = branch_length*random.uniform(.32,.48)
                fork_tip = fork + Vector((math.cos(fork_angle)*fork_len,
                                          random.uniform(.20,.42),
                                          math.sin(fork_angle)*fork_len))
                append_tapered_segment(branch_vertices,branch_faces,fork,fork_tip,
                                       random.uniform(.042,.060),.0055,7)
                branch_total += 1
                for fraction2 in (.46,.78):
                    p = fork.lerp(fork_tip,fraction2) + Vector((0,.035,0))
                    append_snow_lobe(branch_snow_vertices,branch_snow_faces,p,fork_tip-fork,
                                     random.uniform(.13,.22),random.uniform(.07,.105),
                                     random.uniform(.04,.07))
                # Fine tertiary twigs create a delicate winter canopy, not a few bare spokes.
                for twig in range(2):
                    twig_origin = fork.lerp(fork_tip,random.uniform(.42,.86))
                    twig_angle = fork_angle + random.choice((-1,1))*random.uniform(.42,.92)
                    twig_len = fork_len*random.uniform(.34,.55)
                    twig_tip = twig_origin + Vector((math.cos(twig_angle)*twig_len,
                                                    random.uniform(.12,.30),
                                                    math.sin(twig_angle)*twig_len))
                    append_tapered_segment(branch_vertices,branch_faces,twig_origin,twig_tip,
                                           .017,.0022,5)
                    branch_total += 1
    return branch_total

tree_sites = [
    (-10.4,6.2,8.8), (10.1,6.6,8.6),
    (-11.2,-.8,9.1), (11.0,-.3,8.9),
    (-9.8,-7.2,8.2), (9.5,-7.0,8.4),
    (-5.0,10.0,6.7), (5.0,10.2,6.9),
]
# The former procedural tree skeletons are intentionally not placed in the final scene.
# Full snow-covered oak assets are imported after the world-axis conversion below.

# A low riverside railing, set behind the park beds; it connects the garden to the waterfront city.
railing=principled('Riverside park railing | dark iron',(.055,.075,.081),.48,.75)
rail_vertices=[];rail_faces=[]
def add_rail_bar(start,end,radius):append_tapered_segment(rail_vertices,rail_faces,start,end,radius,radius*.86,8)
for x in [i*1.0-10.0 for i in range(21)]:
    z=-11.1;y=terrain_height(x,z)
    add_rail_bar((x,y+.05,z),(x,y+1.03,z),.035)
for yy in (.43,.93):
    add_rail_bar((-10,terrain_height(-10,-11.1)+yy,-11.1),(10,terrain_height(10,-11.1)+yy,-11.1),.047)
create_joined_mesh('Park_Riverside_Iron_Railing',rail_vertices,rail_faces,railing)

# Consolidate repeated furniture objects by material.
metal_props = [join_group(metal_props,'Park_Furniture_and_Rocket_Details')]
join_group(wood_props,'Park_Bench_Weathered_Oak')
join_group(snow_props,'Park_Bench_Snow_Caps')


# ---------- photographic-looking, physical scene lighting for Blender previews ----------
world=bpy.data.worlds.new('Blue hour winter sky') if not bpy.data.worlds else bpy.data.worlds[0]
bpy.context.scene.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.018,.031,.060,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.32

def area_light(name, loc, power, color, size, target):
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.color=color;data.shape='DISK';data.size=size
    obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj);obj.location=loc
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler();return obj
area_light('Moon | cold broad key',(-5,10,4),1650,(.58,.72,1.0),9,(0,0,-2))
area_light('Winter fill | soft cyan',(7,6,-7),920,(.38,.62,1.0),8,(0,0,-3))
area_light('Warm village bounce',(-1,3,8),420,(1.0,.58,.31),6,(0,0,0))

# ---------- camera and render settings for a review render (not exported) ----------
cam_data=bpy.data.cameras.new('GardenReviewCamera');cam=bpy.data.objects.new('GardenReviewCamera',cam_data);bpy.context.collection.objects.link(cam)
cam.location=(0,4.8,15.5);target=Vector((0,2.0,-4.2));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam_data.lens=40
scene=bpy.context.scene;scene.camera=cam
scene.render.engine='BLENDER_EEVEE';scene.eevee.taa_render_samples=24
scene.render.resolution_x=1440;scene.render.resolution_y=900;scene.render.resolution_percentage=72
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/'winter-garden-preview.png')
scene.view_settings.view_transform='AgX'
scene.render.film_transparent=False

# Convert the authored X/Y-up/Z-depth layout into Blender's native X/Y-depth/Z-up basis.
# The glTF exporter then converts Z-up back to glTF Y-up, preserving the Three.js world coordinates.
from mathutils import Matrix
axis_correction = Matrix.Rotation(math.pi * 0.5, 4, 'X')
for obj in list(bpy.context.scene.objects):
    obj.matrix_world = axis_correction @ obj.matrix_world

# Import one CC0 winter oak and instance its mesh with shared geometry/materials.
# The source asset's native up axis is Y; rotate it into Blender's Z-up scene before export.
from mathutils import Vector
winter_oak_path = OUT / 'models' / 'snowy-winter-oak-tree.glb'
if not winter_oak_path.exists():
    raise FileNotFoundError(f'Missing CC0 winter oak model: {winter_oak_path}')
objects_before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=str(winter_oak_path))
imported_objects = list(set(bpy.data.objects) - objects_before)
oak_source = next((obj for obj in imported_objects if obj.type == 'MESH' and obj.name.startswith('Mesh')), None)
if oak_source is None:
    raise RuntimeError('The winter oak GLB did not contain its expected mesh')
# Retain the recognizable trunk/canopy but remove tiny hidden micro-twigs that
# dominate software rendering and do not survive at full-screen viewing distance.
oak_decimate = oak_source.modifiers.new('Real-time park LOD | preserve oak silhouette', 'DECIMATE')
oak_decimate.ratio = 0.48
bpy.context.view_layer.objects.active = oak_source
bpy.ops.object.modifier_apply(modifier=oak_decimate.name)
for obj in imported_objects:
    if obj != oak_source:
        bpy.data.objects.remove(obj, do_unlink=True)
oak_source.name = 'Park_Snowy_Oak_01'
oak_source.rotation_euler[0] = math.pi * 0.5
oak_scale = random.uniform(3.85, 4.25)
oak_source.scale = (oak_scale, oak_scale, oak_scale)

def oak_ground_z(x, depth):
    return terrain_height(x, depth)

def rotated_oak_min_z(obj):
    rotation = obj.rotation_euler.to_matrix()
    return min((rotation @ Vector(c)).z for c in obj.bound_box)

def place_oak(obj, index, x, depth, scale):
    obj.name = f'Park_Snowy_Oak_{index:02d}'
    obj.rotation_euler[0] = math.pi * 0.5
    obj.rotation_euler[2] = random.uniform(-0.18, 0.18)
    obj.scale = (scale, scale, scale)
    minimum = rotated_oak_min_z(obj) * scale
    obj.location = (x, -depth, oak_ground_z(x, depth) - minimum + 0.015)
    obj['asset_source'] = 'Mint Snowy Winter Oak Tree — CC0 1.0'
    return obj

# Use three mature trees on each side to build a long, framed promenade, with two smaller distant crowns.
oak_sites = [
    (-12.0, 7.6, 3.45), (12.0, 7.4, 3.42),
    (-12.3, 0.0, 3.58), (12.3, -0.2, 3.55),
    (-11.8, -7.1, 3.30), (11.8, -7.0, 3.32),
    (-6.8, -10.0, 2.55), (6.8, -10.0, 2.58),
]
oak_instances = []
for index, (x, depth, scale) in enumerate(oak_sites, 1):
    obj = oak_source if index == 1 else oak_source.copy()
    if index > 1:
        obj.data = oak_source.data
        bpy.context.collection.objects.link(obj)
    place_oak(obj, index, x, depth, scale)
    oak_instances.append(obj)
join_group(oak_instances, 'Park_Snowy_Oaks_Cluster')

# ---------- four grounded stick rockets, each linked to the shared ignition line ----------
# These are long-stick display rockets, not mortar shells or launch tubes.
rocket_xs = [-5.8, -3.7, 3.7, 5.8]
rocket_depth = 10.8
native_rocket_y = -rocket_depth
projectile_count = 0

def make_vertical_cylinder(name, radius, depth, location, material, vertices=32, radius_top=None):
    if radius_top is None:
        radius_top = radius
    bpy.ops.mesh.primitive_cone_add(
        vertices=vertices, radius1=radius, radius2=radius_top,
        depth=depth, location=location
    )
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(material)
    return obj

for index, x in enumerate(rocket_xs, 1):
    ground_z = terrain_height(x, rocket_depth)
    body_center_z = ground_z + 1.31
    wrap = rocket_wraps[(index - 1) % len(rocket_wraps)]

    # Tall tapered paper casing with a distinct pointed nose.
    shell = make_vertical_cylinder(
        f'RocketProjectile_{index:02d}', .128, .94,
        (x, native_rocket_y, body_center_z), wrap, 48, .116
    )
    shell['role'] = 'grounded_stick_firework_rocket'
    shell['rocketIndex'] = index
    parts = [shell]
    for poly in shell.data.polygons:
        poly.use_smooth = True

    nose = make_vertical_cylinder(
        f'RocketNose_{index:02d}', .116, .34,
        (x, native_rocket_y, ground_z + 1.95), wrap, 40, .004
    )
    for poly in nose.data.polygons:
        poly.use_smooth = True
    parts.append(nose)

    # Tail nozzle, foil collars and narrow manufactured paper bands.
    parts.append(make_vertical_cylinder(
        f'RocketTailNozzle_{index:02d}', .105, .12,
        (x, native_rocket_y, ground_z + .84), rocket_label, 32, .098
    ))
    for band_index, band_z in enumerate((ground_z + .91, ground_z + 1.70), 1):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=.122 if band_index == 1 else .113,
            minor_radius=.012, major_segments=40, minor_segments=8,
            location=(x, native_rocket_y, band_z)
        )
        band = bpy.context.object
        band.name = f'RocketFoilBand_{index:02d}_{band_index}'
        band.data.materials.append(rocket_foil)
        parts.append(band)

    # A dark printed front label with raised gold year lettering and a starburst.
    bpy.ops.mesh.primitive_cube_add(
        size=1, location=(x, native_rocket_y - .133, body_center_z - .015)
    )
    plaque = bpy.context.object
    plaque.name = f'RocketLabelPanel_{index:02d}'
    plaque.dimensions = (.214, .009, .36)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    plaque.data.materials.append(rocket_label)
    plaque_bevel = plaque.modifiers.new('Rounded printed paper label edges', 'BEVEL')
    plaque_bevel.width = .009
    plaque_bevel.segments = 3
    bpy.context.view_layer.objects.active = plaque
    bpy.ops.object.modifier_apply(modifier=plaque_bevel.name)
    parts.append(plaque)

    bpy.ops.object.text_add(
        location=(x, native_rocket_y - .141, body_center_z - .115),
        rotation=(math.pi / 2, 0, 0)
    )
    year = bpy.context.object
    year.name = f'RocketYearMark_{index:02d}'
    year.data.body = '2027'
    year.data.size = .066
    year.data.align_x = 'CENTER'
    year.data.align_y = 'CENTER'
    year.data.extrude = .0018
    year.data.bevel_depth = .0008
    year.data.materials.append(rocket_foil)
    bpy.ops.object.convert(target='MESH')
    parts.append(bpy.context.object)

    star_vertices = []
    for point_index in range(10):
        angle = math.pi / 2 + point_index * math.pi / 5
        radius = .052 if point_index % 2 == 0 else .023
        star_vertices.append((
            x + math.cos(angle) * radius,
            native_rocket_y - .143,
            body_center_z + .105 + math.sin(angle) * radius
        ))
    star_mesh = bpy.data.meshes.new(f'RocketStarburstMesh_{index:02d}')
    star_mesh.from_pydata(star_vertices, [], [tuple(range(10))])
    star_mesh.materials.append(rocket_foil)
    star_mesh.update()
    star = bpy.data.objects.new(f'RocketStarburst_{index:02d}', star_mesh)
    bpy.context.collection.objects.link(star)
    parts.append(star)

    # Three restrained paper stabilizer fins around the tail.
    for fin_index in range(3):
        angle = fin_index * math.tau / 3 + math.pi / 6
        bpy.ops.mesh.primitive_cube_add(
            size=1,
            location=(
                x + math.cos(angle) * .135,
                native_rocket_y + math.sin(angle) * .135,
                ground_z + 1.015
            )
        )
        fin = bpy.context.object
        fin.name = f'RocketTailFin_{index:02d}_{fin_index:02d}'
        fin.dimensions = (.026, .105, .23)
        fin.rotation_euler[2] = angle
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        fin.data.materials.append(rocket_fin)
        parts.append(fin)

    # Long birch stabilizer stick continues below the casing and is visibly planted.
    stick = make_vertical_cylinder(
        f'RocketWoodenStick_{index:02d}', .011, 2.16,
        (x, native_rocket_y, ground_z - .24), rocket_stick, 16, .020
    )
    for poly in stick.data.polygons:
        poly.use_smooth = True
    parts.append(stick)

    # Small collar binds the wooden stick to the lower edge of the paper casing.
    parts.append(make_vertical_cylinder(
        f'RocketStickCollar_{index:02d}', .029, .075,
        (x, native_rocket_y, ground_z + .77), rocket_foil, 24, .029
    ))

    # Keep the animation pivot at the casing centre; all visual parts move together.
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = shell
    bpy.ops.object.join()
    shell.name = f'RocketProjectile_{index:02d}'
    shell['role'] = 'grounded_stick_firework_rocket'
    shell['rocketIndex'] = index
    shell.scale = (1.12, 1.12, 1.12)
    bpy.context.view_layer.objects.active = shell
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    projectile_count += 1


# ---------- visible ground-laid braided fuses: one lead and four rocket branches ----------
fuse_jacket = principled('Firework fuse | dark olive-brown braided casing', (0.105, 0.092, 0.055), 0.97)
fuse_fiber_light = principled('Firework fuse | dry flax fibres', (0.29, 0.235, 0.135), 0.98)
fuse_fiber_dark = principled('Firework fuse | charcoal fibres', (0.055, 0.052, 0.035), 1.0)

def fuse_surface_height(x, depth):
    # The stone promenade sits 4.7 cm above the snow mesh. Follow its top
    # surface where the cable crosses it; otherwise follow the snow itself.
    surface = terrain_height(x, depth)
    over_pavers = (
        abs(x - park_path_center(depth)) < 2.52
        and 10.0 <= depth <= 15.6
    )
    if over_pavers:
        surface += 0.047
    return surface + 0.085


def fuse_ground_point(x, depth):
    return Vector((x, -depth, fuse_surface_height(x, depth)))

def catmull_rom_points(control_points, steps_per_span=22, follow_snow=True):
    sampled = []
    count = len(control_points)
    for span in range(count - 1):
        p0 = control_points[max(0, span - 1)]
        p1 = control_points[span]
        p2 = control_points[span + 1]
        p3 = control_points[min(count - 1, span + 2)]
        for step in range(steps_per_span):
            t = step / steps_per_span
            t2 = t * t
            t3 = t2 * t
            point = 0.5 * (
                2 * p1
                + (-p0 + p2) * t
                + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
            )
            # Keep the long cord runs resting just above the uneven snow.
            # Only the final short segment climbs from the snow into the rocket tail.
            if follow_snow and span < count - 2:
                point.z = fuse_surface_height(point.x, -point.y)
            sampled.append(point)
    sampled.append(control_points[-1].copy())
    return sampled

def fuse_tube_mesh(name, points, radius, material, sides=8):
    vertices = []
    faces = []
    for index, point in enumerate(points):
        if index == 0:
            tangent = (points[1] - point).normalized()
        elif index == len(points) - 1:
            tangent = (point - points[index - 1]).normalized()
        else:
            tangent = (points[index + 1] - points[index - 1]).normalized()
        side = tangent.cross(Vector((0, 0, 1)))
        if side.length_squared < 0.0001:
            side = tangent.cross(Vector((1, 0, 0)))
        side.normalize()
        up = side.cross(tangent).normalized()
        for ring in range(sides):
            angle = math.tau * ring / sides
            radial = side * math.cos(angle) + up * math.sin(angle)
            vertices.append(point + radial * radius)
    for index in range(len(points) - 1):
        current = index * sides
        following = (index + 1) * sides
        for ring in range(sides):
            nxt = (ring + 1) % sides
            # Winding is outward-facing along the curve.
            faces.append((
                current + ring,
                following + ring,
                following + nxt,
                current + nxt,
            ))
    mesh = bpy.data.meshes.new(name + "Mesh")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(material)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    return obj

def add_static_braided_fuse(control_points, label, rises_to_rocket=False):
    path = catmull_rom_points(
        control_points,
        steps_per_span=26,
        follow_snow=True
    )
    pieces = [fuse_tube_mesh(label + "_Core", path, 0.022, fuse_jacket, 9)]

    # Two narrow helical fibres follow the cord and make its braided texture readable.
    travelled = 0.0
    previous = path[0]
    for strand in range(2):
        strand_points = []
        travelled = 0.0
        for index, point in enumerate(path):
            if index:
                travelled += (point - previous).length
            previous = point
            if index == 0:
                tangent = (path[1] - point).normalized()
            elif index == len(path) - 1:
                tangent = (point - path[index - 1]).normalized()
            else:
                tangent = (path[index + 1] - path[index - 1]).normalized()
            side = tangent.cross(Vector((0, 0, 1)))
            if side.length_squared < 0.0001:
                side = tangent.cross(Vector((1, 0, 0)))
            side.normalize()
            up = side.cross(tangent).normalized()
            angle = travelled * math.tau / 0.16 + strand * math.pi
            offset = side * math.cos(angle) + up * math.sin(angle)
            strand_points.append(point + offset * 0.015)
        pieces.append(fuse_tube_mesh(
            label + ("_FlaxBraid" if strand == 0 else "_DarkBraid"),
            strand_points,
            0.0048,
            fuse_fiber_light if strand == 0 else fuse_fiber_dark,
            5
        ))
    return pieces

# The shared lead enters from the camera-facing edge of the visible snow.
# Its four-way junction and all four branches stay on the camera side of the
# rocket row; the branches then run back from that junction to each rocket.
fuse_start = fuse_ground_point(-3.55, 16.2)
fuse_junction = fuse_ground_point(0.0, 14.2)
main_fuse_controls = [
    fuse_start,
    fuse_ground_point(-3.15, 15.45),
    fuse_ground_point(-1.85, 14.7),
    fuse_junction,
]
static_fuse_parts = add_static_braided_fuse(
    main_fuse_controls, 'Shared_Main_Ignition_Fuse'
)

# Each rocket has its own short tail; all four tails meet the same shared lead.
for index, x in enumerate(rocket_xs, 1):
    side = -1 if x < 0 else 1
    tail_x = x + side * 0.11
    contact_x = x + side * 0.095
    branch_controls = [
        fuse_junction,
        fuse_ground_point(x * 0.18, 13.25),
        fuse_ground_point(x * 0.64, 12.25),
        fuse_ground_point(x * 0.88, 11.35),
        fuse_ground_point(tail_x, rocket_depth - 0.24),
        Vector((
            contact_x,
            -rocket_depth,
            terrain_height(contact_x, rocket_depth) + 0.82
        )),
    ]
    static_fuse_parts.extend(add_static_braided_fuse(
        branch_controls,
        f'Rocket_{index:02d}_Individual_Fuse'
    ))

# A small wrapped knot makes the four-way physical junction explicit.
bpy.ops.mesh.primitive_uv_sphere_add(
    segments=16, ring_count=8,
    radius=0.047,
    location=fuse_junction
)
fuse_knot = bpy.context.object
fuse_knot.name = 'Shared_Fuse_Four_Way_Knot'
fuse_knot.data.materials.append(fuse_jacket)
for polygon in fuse_knot.data.polygons:
    polygon.use_smooth = True
static_fuse_parts.append(fuse_knot)

# Keep the complete ground-fuse network as one named GLB object for the preview.
bpy.ops.object.select_all(action='DESELECT')
for obj in static_fuse_parts:
    obj.select_set(True)
bpy.context.view_layer.objects.active = static_fuse_parts[0]
bpy.ops.object.join()
static_fuse_parts[0].name = 'Park_Firework_Fuses'
static_fuse_parts[0]['role'] = 'one_shared_ignition_lead_with_four_grounded_rocket_branches'

# Park furniture and its iron details remain a single efficient static draw group.
join_group(metal_props, 'Park_Furniture_and_Rocket_Details')

# The authored review camera needs an explicit native Blender transform after the axis conversion.
# Keep it outside the park and looking down the promenade; this camera is for repeatable QA renders.
cam.location = (0.0, -23.2, 4.8)
cam_data.lens = 24.0
review_target = Vector((0.0, 4.6, 1.95))
cam.rotation_euler = (review_target - cam.location).to_track_quat('-Z', 'Y').to_euler()

# Save the editable source .blend, then export the renderable 3D garden as a binary glTF.
blend_path=OUT/'city-winter-garden.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
glb_path=OUT/'city-winter-garden.glb'
bpy.ops.export_scene.gltf(filepath=str(glb_path),export_format='GLB',export_apply=True,export_texcoords=True,export_normals=True,export_materials='EXPORT',export_cameras=False,export_lights=False,export_yup=True,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,export_draco_position_quantization=14,export_draco_normal_quantization=10,export_draco_texcoord_quantization=12)
print('Exported:',glb_path,glb_path.stat().st_size,'bytes')
print('Objects:',len(bpy.data.objects),'Grass blades:',blade_count,'Park benches: 4, lamps: 6, snowy oak instances: 8 (one joined mesh, 0.48 LOD), grounded stick rockets: 4, projectiles:',projectile_count)
# The live Three.js preview is the visual QA surface; do not run an expensive background render here.
print('Blender source and GLB export completed; use winter-garden-preview.html for the real-time render.')
