// Student page: write a draft, get feedback, and see past drafts.
import { useEffect, useRef, useState } from "react";
import { api, logEvent } from "../api.js";
import FeedbackCard from "../components/FeedbackCard.jsx";

export default function WritePage() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [result, setResult] = useState(null); // { submission, feedback } from the API
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const startedLogged = useRef(false);

  const wordCount = body.split(/\s+/).filter(Boolean).length;

  function loadHistory() {
    api("/submissions")
      .then((data) => setHistory(data.submissions))
      .catch((err) => setError(err.message));
  }

  useEffect(loadHistory, []);

  function handleBodyChange(e) {
    // Log only the first keystroke of a draft, not every keystroke.
    if (!startedLogged.current) {
      logEvent("draft_started");
      startedLogged.current = true;
    }
    setBody(e.target.value);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await api("/submissions", { method: "POST", body: { title, body } });
      setResult(data);
      loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="two-columns">
      <div>
        <form className="card" onSubmit={handleSubmit}>
          <label>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label>
            Your draft
            <textarea rows={14} value={body} onChange={handleBodyChange} required />
          </label>
          <div className="row">
            <span className="muted">{wordCount} words</span>
            <button disabled={busy}>{busy ? "Reading your draft…" : "Get feedback"}</button>
          </div>
          {error && <p className="error">{error}</p>}
        </form>

        {result && (
          <FeedbackCard
            key={result.feedback.id}
            feedbackId={result.feedback.id}
            feedback={result.feedback}
          />
        )}
      </div>

      <aside className="card">
        <h2>Your drafts</h2>
        {history.length === 0 && <p className="muted">Nothing yet.</p>}
        <ul className="plain">
          {history.map((item) => (
            <li key={item.id}>
              <strong>{item.title}</strong>
              <div className="muted">
                {new Date(item.createdAt).toLocaleDateString()} · {item.wordCount} words
                {item.rating && ` · rated ${item.rating}/5`}
              </div>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
