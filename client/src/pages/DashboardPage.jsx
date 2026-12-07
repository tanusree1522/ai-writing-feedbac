// Instructor dashboard: headline numbers, activity over time, and
// average feedback scores, drawn with Chart.js.
import { useEffect, useState } from "react";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";
import { Bar, Line } from "react-chartjs-2";
import { api } from "../api.js";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend);

// The event types worth charting, with a fixed color each so the legend
// means the same thing every time the page loads.
const ACTIVITY_SERIES = [
  { eventType: "feedback_requested", label: "Feedback requested", color: "#2563eb" },
  { eventType: "feedback_viewed", label: "Feedback viewed", color: "#16a34a" },
  { eventType: "feedback_rated", label: "Feedback rated", color: "#d97706" },
];

const AREAS = ["thesis", "evidence", "organization", "clarity"];

/** Turns [{day, eventType, count}] rows into Chart.js line-chart data. */
function toActivityChart(rows) {
  const days = [...new Set(rows.map((r) => r.day))];
  return {
    labels: days,
    datasets: ACTIVITY_SERIES.map((series) => ({
      label: series.label,
      borderColor: series.color,
      backgroundColor: series.color,
      data: days.map(
        (day) => rows.find((r) => r.day === day && r.eventType === series.eventType)?.count ?? 0,
      ),
    })),
  };
}

/** Turns [{promptVersion, thesis, evidence, ...}] rows into bar-chart data. */
function toScoresChart(rows) {
  const colors = ["#2563eb", "#9333ea", "#0d9488"];
  return {
    labels: AREAS.map((a) => a[0].toUpperCase() + a.slice(1)),
    datasets: rows.map((row, i) => ({
      label: `Prompt ${row.promptVersion} (${row.feedbackCount} drafts)`,
      backgroundColor: colors[i % colors.length],
      data: AREAS.map((area) => Number(row[area])),
    })),
  };
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api("/analytics/summary"),
      api("/analytics/activity"),
      api("/analytics/scores"),
      api("/analytics/students"),
    ])
      .then(([summary, activity, scores, students]) =>
        setData({
          summary,
          activity: activity.activity,
          scores: scores.scores,
          students: students.students,
        }),
      )
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="center">Loading dashboard…</p>;

  const { summary } = data;
  const stats = [
    ["Students", summary.students],
    ["Drafts submitted", summary.submissions],
    ["Average length", summary.avgWordCount ? `${summary.avgWordCount} words` : "–"],
    ["Average helpfulness", summary.avgRating ? `${summary.avgRating} / 5` : "–"],
  ];

  return (
    <div className="dashboard">
      <div className="stats">
        {stats.map(([label, value]) => (
          <div key={label} className="card stat">
            <span className="muted">{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <section className="card">
        <h2>Activity, last 30 days</h2>
        {data.activity.length === 0 ? (
          <p className="muted">No activity yet.</p>
        ) : (
          <Line data={toActivityChart(data.activity)} />
        )}
      </section>

      <section className="card">
        <h2>Average feedback scores by prompt version</h2>
        {data.scores.length === 0 ? (
          <p className="muted">No feedback yet.</p>
        ) : (
          <Bar
            data={toScoresChart(data.scores)}
            options={{ scales: { y: { min: 0, max: 5, ticks: { stepSize: 1 } } } }}
          />
        )}
      </section>

      <section className="card">
        <h2>Students</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Drafts</th>
              <th>Last draft</th>
            </tr>
          </thead>
          <tbody>
            {data.students.map((s) => (
              <tr key={s.id}>
                <td>{s.displayName}</td>
                <td>{s.submissions}</td>
                <td>{s.lastSubmission ? new Date(s.lastSubmission).toLocaleDateString() : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
