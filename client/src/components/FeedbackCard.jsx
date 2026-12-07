// Shows one piece of AI feedback, with a 1–5 rating the student can give it.
import { useEffect, useState } from "react";
import { api, logEvent } from "../api.js";

const AREA_LABELS = {
  thesis: "Thesis",
  evidence: "Evidence",
  organization: "Organization",
  clarity: "Clarity",
};

export default function FeedbackCard({ feedbackId, feedback, initialRating = null }) {
  const [rating, setRating] = useState(initialRating);
  const [error, setError] = useState("");

  useEffect(() => {
    logEvent("feedback_viewed", { feedbackId });
  }, [feedbackId]);

  async function rate(value) {
    setError("");
    try {
      await api(`/submissions/feedback/${feedbackId}/rating`, {
        method: "POST",
        body: { rating: value },
      });
      setRating(value);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="card feedback">
      <p>{feedback.summary}</p>

      <div className="scores">
        {Object.entries(AREA_LABELS).map(([key, label]) => (
          <div key={key} className="score">
            <span className="muted">{label}</span>
            <strong>{feedback.scores[key]} / 5</strong>
          </div>
        ))}
      </div>

      <h3>What works</h3>
      <ul>
        {feedback.strengths.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>

      <h3>What to revise next</h3>
      <ol>
        {feedback.suggestions.map((s, i) => (
          <li key={i}>
            <span className="tag">{AREA_LABELS[s.area]}</span>
            {s.quote && <q>{s.quote}</q>} {s.comment}
          </li>
        ))}
      </ol>

      <div className="rating">
        <span className="muted">Was this feedback helpful?</span>
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            className={value === rating ? "chip selected" : "chip"}
            onClick={() => rate(value)}
            aria-label={`Rate ${value} out of 5`}
          >
            {value}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
