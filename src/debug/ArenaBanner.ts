import type { ArenaSession } from "./ArenaSession";

type SeriesReport = ReturnType<ArenaSession["seriesReport"]>;

/** Keep the overlay geometry independent of the current encounter phase. */
export function updateArenaBanner(banner: HTMLDivElement, canvasWidth: number, godMode: boolean, report: SeriesReport): void {
    const width = Math.min(760, Math.max(1, canvasWidth - 24));
    const narrow = width < 700;
    const heading = `COMBAT ARENA · TEST CHARACTER${godMode ? " · GOD MODE" : ""}`;
    const counts = report ? `${report.mode.toUpperCase()} ${report.round}/${report.total} · W ${report.victories} / L ${report.defeats} / T ${report.timeouts}` : "SINGLE ENCOUNTER";
    const result = report?.results[report.results.length - 1];
    const outcome = result?.outcome.toUpperCase() ?? "";
    const phase = report?.phase === "cooldown" ? `${outcome ? `${outcome} · ` : ""}NEXT ROUND IN ${(Math.ceil(report.remainingMs / 100) / 10).toFixed(1)}s` :
        report?.phase === "finished" ? `FINISHED${outcome ? ` · ${outcome}` : ""}` :
        report?.phase === "stopped" ? "STOPPED" : report?.phase === "error" ? "ERROR — see F9 for details" : report ? "FIGHT" : "READY";
    // Compact screens get four reserved lines, also independent of phase.
    banner.style.width = `${width}px`;
    banner.style.maxWidth = `${width}px`;
    banner.style.height = narrow ? "80px" : "48px";
    banner.style.fontSize = narrow && width < 330 ? `${Math.max(6, Math.min(12, (width - 30) / 27))}px` : "12px";
    banner.textContent = narrow ? `${heading}\n${counts}\n${phase}\nF9 for controls` : `${heading} · ${counts}\n${phase} · F9 for controls`;
    banner.style.color = report?.phase === "cooldown" ? "#f9d584" : report?.phase === "error" ? "#ff9a9a" : "#e3d39b";
}
