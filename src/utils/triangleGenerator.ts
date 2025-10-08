import { Vec2, Triangle, Group, Params } from '@/types/webgl';

// Util: simple Poisson-ish points via jittered grid
export const generatePoints = (cols: number, rows: number): Vec2[] => {
  const pts: Vec2[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const v = j / rows;
      const jitter = 0.5;
      const ju = (Math.random() - 0.5) * (1 / cols) * jitter;
      const jv = (Math.random() - 0.5) * (1 / rows) * jitter;
      pts.push({ x: u + ju, y: v + jv });
    }
  }
  return pts;
};

export const buildTriangles = (
  cols: number, 
  rows: number, 
  layerCount: number,
  params: Params
): { triangles: Triangle[]; groups: Group[] } => {
  // Calculate dynamic columns based on viewport width
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1920;
  const baseCols = Math.max(4, Math.floor(viewportWidth / 200)); // More columns for wider screens
  const baseRows = 6; // Keep rows constant for consistent height
  
  // Expand the grid for better coverage
  const expandedCols = Math.floor(baseCols * 1.5);
  const expandedRows = Math.floor(baseRows * 1.5);
  const pts = generatePoints(expandedCols, expandedRows);
  const idx = (i: number, j: number) => j * (expandedCols + 1) + i;
  
  const triangles: Triangle[] = [];
  const groupsBuilt: Group[] = [];
  let globalGroupId = 0;

  // Create each layer separately
  for (let layer = 0; layer < layerCount; layer++) {
    // Generate groups for this layer
    const groups: { id: number; cells: { i: number; j: number }[] }[] = [];
    let gid = 0;
    
    for (let j = 0; j < expandedRows; j++) {
      for (let i = 0; i < expandedCols; i++) {
        // choose block size
        let sx = Math.random() < 0.6 ? 2 : 1;
        let sy = Math.random() < 0.6 ? 2 : 1;
        if (i + sx > expandedCols) sx = 1;
        if (j + sy > expandedRows) sy = 1;
        const cells: { i: number; j: number }[] = [];
        for (let y = 0; y < sy; y++) {
          for (let x = 0; x < sx; x++) {
            cells.push({ i: i + x, j: j + y });
          }
        }
        groups.push({ id: gid++, cells });
        i += sx - 1;
      }
    }

    const groupVerts: { id: number; verts: Vec2[]; uv: Vec2[] }[] = groups.map((g) => ({ id: g.id, verts: [], uv: [] }));

    // Process triangles for this layer
    for (const g of groups) {
      for (const c of g.cells) {
        const p00 = pts[idx(c.i, c.j)];
        const p10 = pts[idx(c.i + 1, c.j)];
        const p01 = pts[idx(c.i, c.j + 1)];
        const p11 = pts[idx(c.i + 1, c.j + 1)];
        const diag = Math.random() > 0.5;
        const triDefs = diag
          ? [
              { a: p00, b: p10, c: p11, au: p00, bu: p10, cu: p11 },
              { a: p00, b: p11, c: p01, au: p00, bu: p11, cu: p01 },
            ]
          : [
              { a: p00, b: p10, c: p01, au: p00, bu: p10, cu: p01 },
              { a: p10, b: p11, c: p01, au: p10, bu: p11, cu: p01 },
            ];
        for (const t of triDefs) {
          // Scale up shards by 1.2x with fixed aspect ratio for consistent shard size
          const scale = 1.2;
          const aspectRatio = 1.5; // Fixed aspect ratio - wider than tall
          groupVerts[g.id].verts.push(
            { x: ((t.a.x - 0.5) * 2) * scale * aspectRatio, y: ((0.5 - t.a.y) * 2) * scale },
            { x: ((t.b.x - 0.5) * 2) * scale * aspectRatio, y: ((0.5 - t.b.y) * 2) * scale },
            { x: ((t.c.x - 0.5) * 2) * scale * aspectRatio, y: ((0.5 - t.c.y) * 2) * scale }
          );
          groupVerts[g.id].uv.push(t.a, t.b, t.c);
          triangles.push({
            a: { x: 0, y: 0 },
            b: { x: 0, y: 0 },
            c: { x: 0, y: 0 },
            au: t.au,
            bu: t.bu,
            cu: t.cu,
            groupId: globalGroupId + g.id, // Use global ID
          });
        }
      }
    }

    // Create groups for this layer
    for (const gv of groupVerts) {
      if (gv.verts.length === 0) continue;
      let cx = 0, cy = 0;
      for (const v of gv.verts) { cx += v.x; cy += v.y; }
      cx /= gv.verts.length; cy /= gv.verts.length;
      let ux = 0, uy = 0;
      for (const u of gv.uv) { ux += u.x; uy += u.y; }
      ux /= gv.uv.length; uy /= gv.uv.length;
      const mass = Math.max(0.001, gv.verts.length / 3 * 0.002);
      
      // Use consistent properties for all shards to ensure same colors across layers
      const colorShift = 0.5; // Neutral color shift
      const roughness = 0.3; // Consistent roughness
      const reflectivity = 0.4; // Consistent reflectivity
      const materialType = 0.5; // Consistent material type
      
      // Assign layer properties with proper spacing
      const depth = (layer * params.layerSpacing) - (layerCount - 1) * params.layerSpacing / 2; // centered around 0
      
      // Initialize brightness based on layer - top layer is bright, lower layers start darker
      const initialBrightness = layer === 0 ? 1.0 : 0.3; // Top layer bright, others start subtly dark
      
      groupsBuilt.push({ 
        id: globalGroupId + gv.id, // Use global ID
        pos: { x: cx, y: cy }, 
        vel: { x: 0, y: 0 }, 
        ang: 0, 
        angVel: 0, 
        mass, 
        uvCentroid: { x: ux, y: uy },
        colorShift,
        roughness,
        reflectivity,
        materialType,
        layerId: layer, // All shards in this layer have the same layerId
        depth,
        isActive: true,
        isShattered: false,
        originalPos: { x: cx, y: cy },
        age: 0,
        brightness: initialBrightness
      });
    }

    // Update triangle positions for this layer
    let cursor = triangles.length - (groups.reduce((acc, g) => acc + g.cells.length * 2, 0));
    for (const g of groups) {
      const grp = groupsBuilt.find((gg) => gg.id === globalGroupId + g.id)!;
      for (const c of g.cells) {
        const p00 = pts[idx(c.i, c.j)];
        const p10 = pts[idx(c.i + 1, c.j)];
        const p01 = pts[idx(c.i, c.j + 1)];
        const p11 = pts[idx(c.i + 1, c.j + 1)];
        const diag = Math.random() > 0.5;
        const triSets = diag ? [[p00, p10, p11], [p00, p11, p01]] : [[p00, p10, p01], [p10, p11, p01]];
        for (const tv of triSets) {
          // Scale up shards by 1.2x with fixed aspect ratio for consistent shard size
          const scale = 1.2;
          const aspectRatio = 1.5; // Fixed aspect ratio - wider than tall
          const toClip = (p: Vec2): Vec2 => ({ x: ((p.x - 0.5) * 2) * scale * aspectRatio, y: ((0.5 - p.y) * 2) * scale });
          const va = toClip(tv[0]);
          const vb = toClip(tv[1]);
          const vc = toClip(tv[2]);
          triangles[cursor].a = { x: va.x - grp.pos.x, y: va.y - grp.pos.y };
          triangles[cursor].b = { x: vb.x - grp.pos.x, y: vb.y - grp.pos.y };
          triangles[cursor].c = { x: vc.x - grp.pos.x, y: vc.y - grp.pos.y };
          cursor++;
        }
      }
    }

    globalGroupId += groups.length;
  }

  return { triangles, groups: groupsBuilt };
};
