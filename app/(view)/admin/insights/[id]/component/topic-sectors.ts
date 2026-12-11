const colors = ["#7199ff", "#f0ac63", "#c19de5", "#ecd76e", "#7cb88d"];
const point = (angle: number) => [Math.sin(angle), -Math.cos(angle)];

export function topicSectors<T extends { count: number }>(topics: T[], total: number) {
  let preceding = 0, rank = 1;
  return topics.map((topic, index) => {
    if (index && topic.count !== topics[index - 1].count) rank = index + 1;
    const start = preceding / total * 2 * Math.PI;
    preceding += topic.count;
    const end = preceding / total * 2 * Math.PI;
    const [sx, sy] = point(start), [ex, ey] = point(end);
    const [x, y] = topic.count === total ? [0, 0] : point((start + end) / 2);
    // Fit the 20-unit-high label inside a circle tangent to the sector edges and outer arc.
    const labelDistance = 50 / (1 + Math.sin(Math.min((end - start) / 2, Math.PI / 2)));
    const labelRadius = 50 - labelDistance - 1;
    const labelWidth = Math.min(30, 2 * Math.sqrt(Math.max(0, labelRadius ** 2 - 10 ** 2)));
    const path = topic.count === total ? "M0 -50a50 50 0 1 1 0 100a50 50 0 1 1 0 -100Z"
      : `M0 0L${50 * sx} ${50 * sy}A50 50 0 ${topic.count * 2 > total ? 1 : 0} 1 ${50 * ex} ${50 * ey}Z`;
    return { ...topic, rank, color: colors[index % colors.length], path, x, y, labelWidth, labelDistance };
  });
}
