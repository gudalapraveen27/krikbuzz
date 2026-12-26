import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { client, errorText } from "../api/client.js";

export default function Home() {
  const [matches, setMatches] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => { client.get("/matches").then(({ data }) => setMatches(data)).catch((e) => setError(errorText(e))).finally(() => setLoading(false)); }, []);
  return <>
    <section className="hero"><div><p className="eyebrow"><i className="live-dot" /> THE MATCH CENTRE</p><h1>Every ball.<br /><em>Every roar.</em></h1><p className="hero-copy">Stay in the game with live scores, fan predictions and a smarter view of the action.</p><a className="button primary" href="#matches">Explore matches <span>↘</span></a></div><div className="hero-mark"><span>🏏</span><b>THE GAME<br />IS ON</b><i>EST. EVERY OVER</i></div><div className="hero-line" /></section>
    <section id="matches" className="section-head"><div><p className="eyebrow">ON THE PITCH</p><h2>Live matches</h2></div><span className="section-note">Follow the action as it happens</span></section>
    {loading ? <div className="state-card">Loading the latest scores…</div> : error ? <div className="state-card error">{error}</div> : matches.length ? <div className="match-grid">{matches.map((match) => <Link className="match-card" key={match._id} to={`/matches/${match._id}`}><div className="card-top"><span className={match.status === "live" ? "live-pill" : "status-pill"}>{match.status}</span><span>INNINGS {match.innings}</span></div><div className="teams"><div><span className="team-badge">{match.team1.slice(0, 3).toUpperCase()}</span><b>{match.team1}</b></div><span className="versus">VS</span><div><span className="team-badge gold">{match.team2.slice(0, 3).toUpperCase()}</span><b>{match.team2}</b></div></div><div className="card-score"><strong>{match.runs}/{match.wickets}</strong><span>{Math.floor(match.legalBalls / 6)}.{match.legalBalls % 6} overs</span></div><div className="card-bottom">Open match centre <span>↗</span></div></Link>)}</div> : <div className="state-card">No matches are available yet.</div>}
  </>;
}
