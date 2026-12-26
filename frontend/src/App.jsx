import { Link, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import Home from "./pages/Home.jsx";
import MatchDetails from "./pages/MatchDetails.jsx";
import AuthPage from "./pages/AuthPage.jsx";

function Header() {
  const { user, logout } = useAuth();
  return <header className="topbar"><Link className="brand" to="/">KRIK<span>BUZZ</span><small>LIVE</small></Link><nav><Link to="/">Matches</Link>{user ? <><span className="nav-user">{user.username}</span><button className="link-button" onClick={logout}>Sign out</button></> : <><Link to="/login">Log in</Link><Link className="nav-cta" to="/signup">Join fans</Link></>}</nav></header>;
}
export default function App() {
  return <><Header /><main className="page-shell"><Routes><Route path="/" element={<Home />} /><Route path="/matches/:id" element={<MatchDetails />} /><Route path="/login" element={<AuthPage mode="login" />} /><Route path="/signup" element={<AuthPage mode="signup" />} /><Route path="*" element={<Home />} /></Routes></main><footer>Live cricket, shared together <span>·</span> Krikbuzz Live</footer></>;
}
