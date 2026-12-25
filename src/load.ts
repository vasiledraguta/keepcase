export function loadCreateCaseViewer() {
  return import("./case/controller").then(
    ({ createCaseViewer }) => createCaseViewer
  );
}
