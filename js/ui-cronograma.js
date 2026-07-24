(function () {
  const { cargarProyecto } = window.AltaltiumData;

  async function init() {
    const projectId = getProjectIdFromUrl();
    if (!projectId) {
      window.location.href = "proyectos.html";
      return;
    }
    const hideLoading = showLoadingOverlay();
    let project;
    try {
      project = await cargarProyecto(projectId);
    } catch (e) {
      hideLoading();
      showLoadErrorOverlay("No se pudo cargar el proyecto. Revisa tu conexión e intenta de nuevo.");
      return;
    }
    if (!requireProject(project)) return;

    mountShell("cronograma.html", project, { lockable: false });
    hideLoading();

    renderGanttChart(document.getElementById("chartGantt"), {
      tasks: project.cronograma.gantt || [],
      areaColors: {
        ARQUITECTURA: "var(--chart-cat-1)",
        "CONSTRUCCIÓN": "var(--chart-cat-2)",
        VENTAS: "var(--chart-cat-3)",
      },
    });
  }

  init();
})();
