import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { client, errorText } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

const buckets = ["0-5", "6-10", "11+"];

function ScoreHero({ match, score }) {
  return (
    <section className="score-hero" aria-label="Current match score" aria-live="polite">
      <div className="score-context">
        <span className={match.status === "live" ? "live-pill" : "status-pill"}>{match.status}</span>
        <span>INNINGS {match.innings}</span>
      </div>
      <div className="score-teams">
        <strong>{match.battingTeam || match.team1}</strong><span className="score-versus">VS</span><strong>{match.bowlingTeam || match.team2}</strong>
      </div>
      <div className="score-total">{score?.runs ?? match.runs}<span>/</span>{score?.wickets ?? match.wickets}</div>
      <div className="score-details">
        <span>OVERS <b>{score?.overs ?? `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`}</b></span>
        <span>RUN RATE <b>{Number(score?.runRate || 0).toFixed(2)}</b></span>
      </div>
    </section>
  );
}

function BallFeed({ balls }) {
  return (
    <section className="panel">
      <div className="panel-heading"><div><p className="eyebrow">THE ACTION</p><h2>Ball by ball</h2></div><span className="soft-tag">Newest first</span></div>
      <div className="ball-list" aria-live="polite">
        {balls.length ? balls.map((ball) => (
          <article className="ball-row" key={ball.seq}>
            <div className="ball-over">{ball.over}.{ball.ballInOver}<small>INN {ball.innings}</small></div>
            <div className="ball-copy">
              <b>{ball.isWicket ? "WICKET!" : ball.totalRuns === 4 ? "FOUR!" : ball.totalRuns === 6 ? "SIX!" : `${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"}`}</b>
              <span>{ball.commentary || (ball.extraType ? `${ball.extraType} · ${ball.totalRuns} total.` : "Delivery recorded in the live feed.")}</span>
            </div>
            <strong className={ball.isWicket ? "wicket-mark" : "run-mark"}>{ball.isWicket ? "W" : `+${ball.totalRuns}`}</strong>
          </article>
        )) : <div className="empty-state">The first delivery is just around the corner.</div>}
      </div>
    </section>
  );
}

export default function MatchDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const cursor = useRef(0);
  const currentInnings = useRef(1);
  const [match, setMatch] = useState(null);
  const [score, setScore] = useState(null);
  const [balls, setBalls] = useState([]);
  const [messages, setMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatText, setChatText] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [bucket, setBucket] = useState("");
  const [predictionLocked, setPredictionLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [detail, chat, board] = await Promise.all([
        client.get(`/matches/${id}`),
        client.get(`/matches/${id}/chat`), client.get(`/matches/${id}/leaderboard`)
      ]);
      const recent = (detail.data.balls || []).slice().reverse();
      cursor.current = detail.data.lastSeq || 0;
      currentInnings.current = detail.data.match.innings;
      setMatch(detail.data.match);
      setScore(detail.data.scoreboard);
      setBalls(recent);
      setMessages(chat.data.messages);
      setLeaderboard(board.data.leaderboard);
    } catch (requestError) {
      setError(errorText(requestError));
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!match) return undefined;
    const base = (import.meta.env.VITE_SOCKET_URL || "http://localhost:5000").replace(/\/$/, "");
    let socket;
    let retryTimer;
    let retryDelay = 500;
    let stopped = false;

    const connect = () => {
      if (stopped) return;
      const url = new URL(`${base}/ws`);
      url.searchParams.set("matchId", id);
      url.searchParams.set("since", String(cursor.current));
      socket = new WebSocket(url);
      socket.onopen = () => { retryDelay = 500; };
      socket.onmessage = ({ data }) => {
        let event;
        try { event = JSON.parse(data); } catch { return; }
        if (event.type === "ball") {
          if (!Number.isSafeInteger(event.seq) || event.seq <= cursor.current) return;
          cursor.current = event.seq;
          setBalls((old) => [event, ...old.filter((ball) => ball.seq !== event.seq)].slice(0, 30));
          setScore((old) => {
            if (!old || event.innings !== currentInnings.current) return old;
            const legalBalls = old.legalBalls + Number(event.isLegal);
            const runs = old.runs + event.totalRuns;
            return { ...old, runs, wickets: old.wickets + Number(event.isWicket), legalBalls, overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`, runRate: legalBalls ? Number((runs / (legalBalls / 6)).toFixed(2)) : 0 };
          });
          setMatch((old) => old && event.innings === old.innings ? { ...old, runs: old.runs + event.totalRuns, wickets: old.wickets + Number(event.isWicket), legalBalls: old.legalBalls + Number(event.isLegal) } : old);
          if (event.isLegal && event.ballInOver === 6) refreshLeaderboard();
        } else if (event.type === "commentary") {
          setBalls((old) => old.map((ball) => ball.seq === event.seq ? { ...ball, commentary: event.commentary } : ball));
        } else if (event.type === "match-state") {
          currentInnings.current = event.innings;
          setMatch(event);
          setScore({ runs: event.runs, wickets: event.wickets, legalBalls: event.legalBalls, overs: "0.0", runRate: 0 });
          refreshLeaderboard();
        } else if (event.type === "innings-summary") {
          setMatch((old) => old ? { ...old, inningsSummary: event.inningsSummary } : old);
        } else if (event.type === "chat-message") {
          setMessages((old) => [...old, event].slice(-100));
        }
      };
      socket.onclose = () => {
        if (!stopped) {
          retryTimer = setTimeout(connect, retryDelay);
          retryDelay = Math.min(retryDelay * 2, 5000);
        }
      };
      socket.onerror = () => socket.close();
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      socket?.close();
    };
  }, [id, match?._id]);

  const submit = async (operation) => {
    setBusy(true);
    setError("");
    try { await operation(); }
    catch (requestError) { setError(errorText(requestError)); }
    finally { setBusy(false); }
  };

  const sendChat = (event) => {
    event.preventDefault();
    if (!chatText.trim()) return;
    void submit(async () => {
      await client.post(`/matches/${id}/chat`, { text: chatText });
      setChatText("");
    });
  };

  const ask = (event) => {
    event.preventDefault();
    if (!question.trim()) return;
    void submit(async () => {
      const result = await client.post(`/matches/${id}/ask`, { question });
      setAnswer(result.data.answer);
    });
  };

  const predict = (selectedBucket) => void submit(async () => {
    const over = Math.floor(match.legalBalls / 6) + 1;
    await client.post(`/matches/${id}/predictions`, { innings: match.innings, over, bucket: selectedBucket });
    setPredictionLocked(true);
    setError(`Prediction locked for innings ${match.innings}, over ${over}.`);
  });

  const refreshLeaderboard = () => {
    client.get(`/matches/${id}/leaderboard`)
      .then(({ data }) => setLeaderboard(data.leaderboard))
      .catch((requestError) => setError(errorText(requestError)));
  };

  if (!match) return <div className={`state-card ${error ? "error" : ""}`}>{error || "Loading match centre…"}<p><Link to="/">← Back to matches</Link></p></div>;

  return <>
    <div className="back-row"><Link to="/">← All matches</Link><span>LIVE MATCH CENTRE</span></div>
    <ScoreHero match={match} score={score} />
    {error && <div className={`notice ${error.includes("locked for") ? "success" : "error"}`} role="status">{error}</div>}
    {match.inningsSummary && <section className="panel summary-panel"><p className="eyebrow">LAST INNINGS SUMMARY</p><p>{match.inningsSummary}</p></section>}
    <div className="match-layout">
      <div className="main-column">
        <BallFeed balls={balls} />
        <section className="panel ask-panel">
          <div className="panel-heading"><div><p className="eyebrow">POWERED BY MATCH DATA</p><h2>Ask the match</h2></div><span className="ai-icon">✳</span></div>
          <p className="muted">Ask about the score, overs or stored deliveries. Answers use match records.</p>
          <form className="ask-form" onSubmit={ask}>
            <input aria-label="Ask about this match" placeholder="What happened in the last over?" value={question} onChange={(event) => setQuestion(event.target.value)} />
            <button className="button dark" disabled={!user || busy}>{user ? "Ask ↗" : "Sign in to ask"}</button>
          </form>
          {answer && <div className="answer-box" aria-live="polite"><b>Krik AI</b><p>{answer}</p></div>}
        </section>
      </div>
      <aside className="side-column">
        <section className="panel prediction-panel">
          <div className="panel-heading"><div><p className="eyebrow">FAN PREDICTION</p><h2>Next over runs</h2></div><span className="coin">✦</span></div>
          <p className="muted">Pick a runs bucket. Right bucket earns 10 points; next bucket earns 3.</p>
          <div className="bucket-options" role="group" aria-label="Pick next over runs bucket">
            {buckets.map((option) => <button key={option} className={`bucket-button ${bucket === option ? "selected" : ""}`} aria-pressed={bucket === option} disabled={!user || busy || predictionLocked || match.legalBalls % 6 !== 0} onClick={() => { setBucket(option); void predict(option); }}>{option}</button>)}
          </div>
          <small className="microcopy">Predictions lock at the first ball of each over.</small>
        </section>
        <section className="panel chat-panel">
          <div className="panel-heading"><div><p className="eyebrow">IN THE STANDS</p><h2>Fan chat</h2></div><span className="chat-count">{messages.length} messages</span></div>
          <div className="chat-messages" aria-live="polite">
            {messages.length ? messages.slice(-30).map((item) => <div className="chat-line" key={item._id || item.id || `${item.username}-${item.createdAt}`}><span aria-hidden="true">{item.username?.slice(0, 1).toUpperCase()}</span><div><b>{item.username}</b><p>{item.text || item.message}</p></div></div>) : <div className="empty-state">Be the first to react.</div>}
          </div>
          <form className="chat-form" onSubmit={sendChat}><input aria-label="Chat message" maxLength="400" placeholder={user ? "Add to the conversation…" : "Sign in to join chat"} value={chatText} disabled={!user} onChange={(event) => setChatText(event.target.value)} /><button aria-label="Send message" disabled={!user || busy || !chatText.trim()}>↑</button></form>
          <small className="microcopy">5 messages per 10 seconds · Keep it respectful</small>
        </section>
        <section className="panel leaderboard-panel">
          <div className="panel-heading"><div><p className="eyebrow">PREDICTION TABLE</p><h2>Leaderboard</h2></div><span className="coin">♛</span></div>
          {leaderboard.length ? leaderboard.slice(0, 5).map((entry, index) => <div className="leader-row" key={entry.userId}><span className="leader-rank">0{index + 1}</span><b>{entry.username}</b><strong>{entry.points} pts</strong></div>) : <div className="empty-state">Points appear once an over is complete.</div>}
        </section>
      </aside>
    </div>
  </>;
}
