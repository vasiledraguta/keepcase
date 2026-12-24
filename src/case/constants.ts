export const CASE_WIDTH = 1.36;
export const CASE_HEIGHT = 1.9;
export const CASE_DEPTH = 0.14;
export const WALL_THICKNESS = 0.014;
export const HINGE_RADIUS = WALL_THICKNESS / 2;
export const HINGE_SPAN = CASE_DEPTH - 2 * HINGE_RADIUS;
export const RIM_THICKNESS = 0.024;
export const CORNER_RADIUS = 0.05;
export const FOLD_RADIUS = 0.01;
export const BEVEL_SIZE = 0.006;
export const SEAM_Z = 0.01;
export const SEAM_GAP = 0.003;

export const SLEEVE_LIFT = 0.0015;
export const SLEEVE_WIDTH = CASE_WIDTH - FOLD_RADIUS - 0.03;
export const SLEEVE_HEIGHT = CASE_HEIGHT - 0.056;
export const SLEEVE_X = (FOLD_RADIUS - 0.03) / 2;

export const LID_OPEN_ANGLE = -2.5;
export const LID_FLAT_ANGLE = -2.98;
export const SPINE_SHARE = 0.46;

export const BOOKLET_WIDTH = CASE_WIDTH - 0.13;
export const BOOKLET_HEIGHT = CASE_HEIGHT - 0.13;

export const FLOOR_Z = -CASE_DEPTH / 2 + WALL_THICKNESS;
export const DISC_SEAT = 0.022;
export const DISC_THICKNESS = 0.012;
export const DISC_Z = FLOOR_Z + DISC_SEAT + DISC_THICKNESS / 2;
export const DISC_RADIUS = 0.6;
export const DISC_LABEL_RADIUS = 0.588;
export const DISC_HUB_RADIUS = 0.17;
export const DISC_HOLE_RADIUS = 0.075;

export const CAMERA_POSITION: [number, number, number] = [0, 0.75, 5.6];
export const CAMERA_DISTANCE = Math.hypot(...CAMERA_POSITION);
export const CAMERA_FOV = 28;
export const TAN_HALF_FOV = Math.tan((CAMERA_FOV * Math.PI) / 360);
export const PULL_DISTANCE = 0.5;

export const TAU = Math.PI * 2;
