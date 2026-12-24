import { type BufferGeometry, Group, type Material, Mesh } from "three";
import {
  CASE_DEPTH,
  CASE_WIDTH,
  DISC_HUB_RADIUS,
  DISC_THICKNESS,
  DISC_Z,
  HINGE_RADIUS,
  HINGE_SPAN,
  SLEEVE_LIFT,
  SLEEVE_X,
  SPINE_SHARE,
  WALL_THICKNESS,
} from "./constants";
import type { CaseDisc } from "../types";
import { hubRadius } from "./art/label";
import { type CaseGeometries, createDiscFace } from "./geometry";
import type { CaseMaterials, SharedMaterials } from "./materials";

export interface CaseRig {
  stage: Group;
  holder: Group;
  root: Group;
  spineHinge: Group;
  lidHinge: Group;
  disc: Group;
  holdsDisc: boolean;
  booklet: Group;
  contactShadow: Mesh;
  targets: { shell: Mesh[]; disc: Mesh };
  setLid(angle: number): void;
  setDisc(disc: CaseDisc | false | undefined): void;
}

const LABEL_LIFT = 0.0003;
const HINGE_X = -CASE_WIDTH / 2 + HINGE_RADIUS;
const HINGE_Z = HINGE_SPAN / 2;

function solid<Shape extends BufferGeometry>(
  geometry: Shape,
  material: Material,
  casts = true
) {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildCaseRig(
  geometries: CaseGeometries,
  shared: SharedMaterials,
  materials: CaseMaterials
): CaseRig {
  const contactShadow = new Mesh(geometries.shadowPlane, materials.shadow);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.renderOrder = -1;

  const stage = new Group();
  const holder = new Group();
  holder.rotation.order = "YZX";
  const root = new Group();
  root.visible = false;
  stage.add(holder);
  holder.add(root);

  const backSleeve = solid(geometries.sleeve, materials.back, false);
  backSleeve.position.set(SLEEVE_X, 0, -CASE_DEPTH / 2 - SLEEVE_LIFT);
  backSleeve.rotation.y = Math.PI;
  const backPocket = solid(geometries.pocket, shared.pocketBack, false);
  backPocket.position.z = -CASE_DEPTH / 2 - SLEEVE_LIFT / 2;
  root.add(solid(geometries.base, shared.base), backSleeve, backPocket);

  const spineHinge = new Group();
  spineHinge.position.set(HINGE_X, 0, -HINGE_Z);
  const spine = new Group();
  spine.position.set(-HINGE_X, 0, HINGE_Z);
  spine.add(
    solid(geometries.spinePanel, shared.base),
    solid(geometries.spine, materials.spine, false)
  );
  const lidHinge = new Group();
  lidHinge.position.z = HINGE_SPAN;
  const lid = new Group();
  lid.position.set(-HINGE_X, 0, -HINGE_Z);
  lidHinge.add(lid);
  spineHinge.add(spine, lidHinge);
  root.add(spineHinge);

  const frontSleeve = solid(geometries.sleeve, materials.cover, false);
  frontSleeve.position.set(SLEEVE_X, 0, CASE_DEPTH / 2 + SLEEVE_LIFT);
  const frontPocket = solid(geometries.pocket, shared.pocket, false);
  frontPocket.position.z = CASE_DEPTH / 2 + SLEEVE_LIFT / 2;
  lid.add(solid(geometries.lid, shared.lid), frontSleeve, frontPocket);

  const disc = new Group();
  disc.position.z = DISC_Z;
  disc.visible = false;
  const label = solid(createDiscFace(DISC_HUB_RADIUS), materials.label);
  label.position.z = DISC_THICKNESS / 2 + LABEL_LIFT;
  const data = solid(geometries.discFace, shared.data, false);
  data.position.z = -DISC_THICKNESS / 2;
  data.rotation.y = Math.PI;
  const hubPrint = new Mesh(geometries.discHubPrint, shared.hubPrint);
  hubPrint.position.z = DISC_THICKNESS / 2 + LABEL_LIFT;
  disc.add(label, data, new Mesh(geometries.discBody, shared.clear), hubPrint);
  root.add(disc);

  const inside = CASE_DEPTH / 2 - WALL_THICKNESS;
  const booklet = new Group();
  booklet.position.set(0.008, 0, inside - 0.006);
  booklet.visible = false;
  const bookletFront = solid(
    geometries.bookletFront,
    materials.bookletFront,
    false
  );
  bookletFront.position.z = -0.0042;
  bookletFront.rotation.y = Math.PI;
  booklet.add(solid(geometries.bookletBody, shared.paper), bookletFront);

  lid.add(booklet);

  const target = (geometry: BufferGeometry, parent: Group, z = 0) => {
    const mesh = new Mesh(geometry, shared.paper);
    mesh.position.z = z;
    mesh.visible = false;
    parent.add(mesh);
    return mesh;
  };
  const targets = {
    shell: [
      target(geometries.halfTarget, root, -CASE_DEPTH / 4),
      target(geometries.halfTarget, lid, CASE_DEPTH / 4),
    ],
    disc: target(geometries.discTarget, disc),
  };

  const rig: CaseRig = {
    stage,
    holder,
    root,
    spineHinge,
    lidHinge,
    disc,
    booklet,
    contactShadow,
    targets,
    holdsDisc: true,
    setLid(angle) {
      spineHinge.rotation.y = angle * SPINE_SHARE;
      lidHinge.rotation.y = angle * (1 - SPINE_SHARE);
    },
    setDisc(next) {
      rig.holdsDisc = next !== false;
      const hub = hubRadius(next);
      if (hub === label.geometry.parameters.innerRadius) return;
      label.geometry.dispose();
      label.geometry = createDiscFace(hub);
      hubPrint.visible = hub >= DISC_HUB_RADIUS;
    },
  };
  return rig;
}
