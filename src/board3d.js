import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Engine } from "@babylonjs/core/Engines/engine";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Scene } from "@babylonjs/core/scene";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import "@babylonjs/core/Culling/ray";
import { COLS, ROWS, SIZE, clamp, state } from "./state.js";

// Optional 3D layer (currently disabled in main.js). Kept isolated so WebGL is never required to play.
export function createBoard3D() {
const COLORS = ["#ffffff", "#f4e8ff", "#ff5fa2", "#38d9c3", "#ff7bbd", "#ffbf69", "#f28c28", "#9be7ff", "#ffd166"];

const canvas = document.querySelector("#game-canvas");
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
const scene = new Scene(engine);
scene.clearColor = new Color4(0, 0, 0, 0);

const camera = new ArcRotateCamera("camera", -Math.PI / 2, 1.05, 13.2, Vector3.Zero(), scene);
camera.lowerRadiusLimit = camera.upperRadiusLimit = 13.2;
camera.lowerBetaLimit = camera.upperBetaLimit = 1.05;
camera.inputs.clear();
new HemisphericLight("candy-light", new Vector3(0, 1, 0), scene).intensity = 0.9;

const materials = new Map();
const materialFor = (color, specular = 0.55) => {
  if (!materials.has(color)) {
    const material = new StandardMaterial(`mat-${color}`, scene);
    material.diffuseColor = Color3.FromHexString(color);
    material.specularColor = new Color3(specular, specular, specular);
    material.specularPower = 64;
    materials.set(color, material);
  }
  return materials.get(color);
};

const boardRoot = MeshBuilder.CreateGround("board-root", { width: COLS * 2.1, height: ROWS * 1.7 }, scene);
boardRoot.material = materialFor("#fffaf3", 0.2);
boardRoot.position.y = -0.05;
const cellMeshes = [];
const itemMeshes = new Map();

const cellPosition = (index) => {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return new Vector3((col - (COLS - 1) / 2) * 2.05, 0.12, (row - (ROWS - 1) / 2) * 1.62);
};

for (let index = 0; index < SIZE; index += 1) {
  const cell = MeshBuilder.CreateBox(`cell-${index}`, { width: 1.85, height: 0.18, depth: 1.42 }, scene);
  cell.position = cellPosition(index);
  cell.material = materialFor(index % 2 ? "#ffd0e3" : "#ffe3ef", 0.25);
  cellMeshes.push(cell);
}

function createItemMesh(level, index) {
  const root = new TransformNode(`item-${index}`, scene);
  root.position = cellPosition(index).add(new Vector3(0, 0.48, 0));
  const color = COLORS[level];
  let body;
  if (level === 1) body = MeshBuilder.CreateBox(`sugar-${index}`, { size: 1.05 }, scene);
  else if (level === 2) body = MeshBuilder.CreateSphere(`hard-${index}`, { diameter: 1.08, segments: 24 }, scene);
  else if (level === 3) body = MeshBuilder.CreateBox(`wrap-${index}`, { width: 1.12, height: 0.88, depth: 1.05 }, scene);
  else if (level === 4) body = MeshBuilder.CreateCylinder(`lollipop-${index}`, { diameter: 1.03, height: 0.25, tessellation: 32 }, scene);
  else if (level === 5) body = MeshBuilder.CreateCylinder(`cupcake-${index}`, { diameterTop: 0.9, diameterBottom: 0.68, height: 0.9, tessellation: 32 }, scene);
  else if (level === 6) body = MeshBuilder.CreateCylinder(`cake-${index}`, { diameter: 1.12, height: 0.9, tessellation: 32 }, scene);
  else if (level === 7) body = MeshBuilder.CreateCylinder(`jar-${index}`, { diameter: 1.1, height: 1.12, tessellation: 32 }, scene);
  else body = MeshBuilder.CreateCylinder(`trophy-${index}`, { diameter: 1.08, height: 1.15, tessellation: 32 }, scene);
  body.material = materialFor(color);
  body.parent = root;
  body.metadata = { index };
  body.isPickable = true;
  if (level >= 4) {
    const topper = MeshBuilder.CreateSphere(`topper-${index}`, { diameter: 0.32 + level * 0.02, segments: 16 }, scene);
    topper.position.y = level === 8 ? 0.72 : 0.57;
    topper.material = materialFor(level === 8 ? "#ffb703" : "#ff8fc8");
    topper.parent = root;
  }
  if (level === 4) {
    const stick = MeshBuilder.CreateCylinder(`stick-${index}`, { diameter: 0.12, height: 0.75, tessellation: 16 }, scene);
    stick.position.y = -0.43; stick.material = materialFor("#fff1d6"); stick.parent = root;
  }
  if (level === 8) {
    root.scaling = new Vector3(1.08, 1.08, 1.08);
  }
  return root;
}

function disposeItem(index) {
  itemMeshes.get(index)?.dispose(false, true);
  itemMeshes.delete(index);
}

function renderItem(index, pulse = false) {
  disposeItem(index);
  const level = state.board[index];
  if (!level) return;
  const mesh = createItemMesh(level, index);
  itemMeshes.set(index, mesh);
  if (pulse) {
    mesh.scaling = Vector3.Zero();
    const start = performance.now();
    const animate = (now) => {
      const progress = clamp((now - start) / 220, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      mesh.scaling = new Vector3(eased, eased, eased);
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }
}


  engine.runRenderLoop(() => scene.render());
  window.addEventListener("resize", () => engine.resize());
  return { renderItem, renderBoard() { for (let index = 0; index < SIZE; index += 1) renderItem(index); } };
}
