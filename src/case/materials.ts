import {
  BackSide,
  DataTexture,
  DoubleSide,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RGBAFormat,
  type Texture,
  UnsignedByteType,
  Vector2,
} from "three";
import { disposeTexture } from "./art/canvas";
import type { SurfaceTextures } from "./art/surfaces";
import {
  applyDiscOptics,
  applyFoil,
  applyRelief,
  applySharpPrint,
} from "./optics";

const DEFAULT_PLASTIC = "#17171a";
const PRINT_WHITE = "#dadada";
const FILM_NORMAL_SCALE = new Vector2(0.11, 0.11);
const GRAIN_NORMAL_SCALE = new Vector2(0.07, 0.07);

export interface PlasticFinish {
  color?: string;
  translucent?: boolean;
}

function pixel(value: number) {
  const texture = new DataTexture(
    new Uint8Array([value, value, value, 255]),
    1,
    1,
    RGBAFormat,
    UnsignedByteType
  );
  texture.needsUpdate = true;
  return texture;
}

export function createSharedMaterials(
  surfaces: SurfaceTextures,
  occlusion: { base: Texture; lid: Texture },
  sparks: Texture
) {
  const white1x1 = pixel(255);
  const black1x1 = pixel(0);

  const createPlastic = (shade: Texture) => {
    const material = new MeshPhysicalMaterial({
      color: DEFAULT_PLASTIC,
      roughness: 0.4,
      normalMap: surfaces.grain,
      normalScale: GRAIN_NORMAL_SCALE,
      clearcoat: 0.22,
      clearcoatRoughness: 0.22,
      aoMap: shade,
      ior: 1.49,
    });
    shade.channel = 1;
    applyRelief(material, 0.0035);
    return material;
  };
  const base = createPlastic(occlusion.base);
  const lid = createPlastic(occlusion.lid);

  const pocket = new MeshPhysicalMaterial({
    color: DEFAULT_PLASTIC,
    roughness: 0.42,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    clearcoatNormalMap: surfaces.filmNormal,
    clearcoatNormalScale: FILM_NORMAL_SCALE,
    ior: 1.49,
  });
  const pocketBack = pocket.clone();
  pocketBack.side = BackSide;
  const clear = new MeshPhysicalMaterial({
    color: "#cfd8de",
    transparent: true,
    opacity: 0.22,
    roughness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    side: DoubleSide,
    depthWrite: false,
  });
  const hubPrint = new MeshStandardMaterial({
    map: surfaces.hubPrint,
    transparent: true,
    roughness: 0.55,
    depthWrite: false,
  });
  const paper = new MeshStandardMaterial({
    color: "#ecebe6",
    roughness: 0.8,
  });
  const data = new MeshPhysicalMaterial({
    color: "#8f8a9c",
    metalness: 1,
    roughness: 1,
    roughnessMap: surfaces.discData,
    iridescenceMap: surfaces.discData,
    iridescence: 0.001,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });
  applyDiscOptics(data, {
    light: sparks,
    pitch: 1250,
    strength: 1.6,
    blur: 0.05,
  });

  const shared = {
    white1x1,
    black1x1,
    base,
    lid,
    pocket,
    pocketBack,
    clear,
    hubPrint,
    paper,
    data,
  };

  return {
    ...shared,
    setPlastic({
      color = DEFAULT_PLASTIC,
      translucent = false,
    }: PlasticFinish) {
      for (const material of [base, lid, pocket, pocketBack]) {
        const changed = material.transmission > 0 !== translucent;
        material.transmission = translucent ? 0.8 : 0;
        material.thickness = translucent ? 0.04 : 0;
        material.attenuationDistance = translucent ? 0.05 : Infinity;
        material.attenuationColor.set(translucent ? color : "#ffffff");
        material.color.set(color);
        material.emissive.set(translucent ? color : "#000000");
        material.emissiveIntensity = translucent ? 0.1 : 0;
        if (material === base || material === lid) {
          material.roughness = translucent ? 0.2 : 0.4;
          material.clearcoat = translucent ? 0.8 : 0.22;
          material.clearcoatRoughness = translucent ? 0.08 : 0.22;
        }
        if (changed) material.needsUpdate = true;
      }
    },
    dispose() {
      for (const resource of Object.values(shared)) resource.dispose();
    },
  };
}

export type SharedMaterials = ReturnType<typeof createSharedMaterials>;

function createFilmMaterial(placeholder: Texture, surfaces: SurfaceTextures) {
  return new MeshPhysicalMaterial({
    color: PRINT_WHITE,
    map: placeholder,
    roughness: 0.55,
    specularIntensity: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
    clearcoatRoughnessMap: surfaces.filmWear,
    clearcoatNormalMap: surfaces.filmNormal,
    clearcoatNormalScale: FILM_NORMAL_SCALE,
  });
}

type TextureSlot =
  | "cover"
  | "foil"
  | "back"
  | "spine"
  | "label"
  | "labelSurface"
  | "page"
  | "tape";

export function createCaseMaterials(
  { white1x1: placeholder, black1x1 }: SharedMaterials,
  surfaces: SurfaceTextures,
  sparks: Texture
) {
  const cover = createFilmMaterial(placeholder, surfaces);
  const foil = {
    foilMap: { value: black1x1 as Texture },
    foilAmount: { value: 0 },
  };
  applyFoil(cover, foil, {
    light: sparks,
    pitch: 1500,
    strength: 1.4,
    blur: 0.1,
  });
  const back = createFilmMaterial(placeholder, surfaces);
  const spine = createFilmMaterial(placeholder, surfaces);
  applySharpPrint(back);
  applySharpPrint(spine);
  const label = new MeshPhysicalMaterial({
    map: placeholder,
    roughnessMap: placeholder,
    metalnessMap: placeholder,
    iridescenceMap: placeholder,
    roughness: 1,
    metalness: 1,
    anisotropy: 0.8,
    anisotropyMap: surfaces.radialDirections,
    iridescence: 0.08,
    iridescenceIOR: 1.5,
    iridescenceThicknessMinimum: 260,
    iridescenceThicknessMaximum: 380,
    clearcoat: 0.45,
    clearcoatRoughness: 0.08,
    shadowSide: DoubleSide,
  });
  applyDiscOptics(label, {
    light: sparks,
    pitch: 1250,
    strength: 0.9,
    blur: 0.06,
  });
  const bookletFront = new MeshStandardMaterial({
    map: placeholder,
    roughness: 0.45,
  });
  const page = new MeshStandardMaterial({
    map: placeholder,
    alphaTest: 0.5,
    roughness: 0.92,
  });
  const tape = new MeshStandardMaterial({
    map: placeholder,
    transparent: true,
    depthWrite: false,
    roughness: 0.35,
  });
  const shadow = new MeshBasicMaterial({
    map: surfaces.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0,
  });

  const materials = {
    cover,
    back,
    spine,
    label,
    bookletFront,
    page,
    tape,
    shadow,
  };

  const owned: Record<TextureSlot, Texture | null> = {
    cover: null,
    foil: null,
    back: null,
    spine: null,
    label: null,
    labelSurface: null,
    page: null,
    tape: null,
  };

  const own = (slot: TextureSlot, texture: Texture | null) => {
    disposeTexture(owned[slot]);
    owned[slot] = texture;
    return texture ?? placeholder;
  };

  const clearTextures = () => {
    const mapped = [cover, bookletFront, back, spine, label, page, tape];
    for (const material of mapped) material.map = placeholder;
    label.roughnessMap = placeholder;
    label.metalnessMap = placeholder;
    label.iridescenceMap = placeholder;
    foil.foilMap.value = black1x1;
    foil.foilAmount.value = 0;
    for (const slot of Object.keys(owned) as TextureSlot[]) own(slot, null);
  };

  const dispose = () => {
    clearTextures();
    for (const material of Object.values(materials)) material.dispose();
  };

  return {
    ...materials,
    applyInitial(
      coverTex: Texture,
      spineTex: Texture,
      foilTex: Texture | null,
      backColor: string
    ) {
      clearTextures();
      cover.map = own("cover", coverTex);
      bookletFront.map = coverTex;
      if (foilTex) {
        own("foil", foilTex);
        foil.foilMap.value = foilTex;
        foil.foilAmount.value = 1;
      }
      spine.map = own("spine", spineTex);
      back.color.set(backColor);
      label.color.set("#1a1a1a");
    },
    setBack(texture: Texture) {
      back.map = own("back", texture);
      back.color.set(PRINT_WHITE);
    },
    setLabel(map: Texture, surface: Texture) {
      label.map = own("label", map);
      const channels = own("labelSurface", surface);
      label.roughnessMap = channels;
      label.metalnessMap = channels;
      label.iridescenceMap = channels;
      label.color.set("#ffffff");
    },
    setNote(pageTex: Texture | null, tapeTex: Texture | null) {
      page.map = own("page", pageTex);
      tape.map = own("tape", tapeTex);
    },
    clearTextures,
    dispose,
  };
}

export type CaseMaterials = ReturnType<typeof createCaseMaterials>;
