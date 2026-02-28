import { Router, Route, Switch } from "wouter";
import Home from "./pages/home/page";
import Record from "./pages/record/page";
import "./App.css";

// Navigation Component
function Navigation() {
  return (
    <nav className="navigation">
      <div className="nav-container">
        <a href="/" className="nav-link">
          <span className="nav-icon">🎥</span>
          <span>Background Studio</span>
        </a>
        <a href="/record" className="nav-link">
          <span className="nav-icon">🎤</span>
          <span>Audio Studio</span>
        </a>
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <Router>
      <Navigation />
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/record" component={Record} />
        <Route path="/:rest*">
          <div className="app">
            <div className="not-found">
              <h1>404 - Page Not Found</h1>
              <p>The page you're looking for doesn't exist.</p>
              <a href="/" className="btn btn-primary">Go Home</a>
            </div>
          </div>
        </Route>
      </Switch>
      
      <style>{`
        .navigation {
          background: #1a1a26;
          border-bottom: 1px solid rgba(255,255,255,0.07);
          padding: 0;
          position: sticky;
          top: 0;
          z-index: 100;
        }
        
        .nav-container {
          max-width: 960px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 2rem;
          padding: 1rem 2rem;
        }
        
        .nav-link {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.75rem 1.5rem;
          border-radius: 8px;
          text-decoration: none;
          color: #6666a0;
          font-family: "'DM Sans', sans-serif";
          font-size: 14px;
          font-weight: 500;
          transition: all 0.2s;
          border: 1px solid transparent;
        }
        
        .nav-link:hover {
          color: #e8e8f0;
          background: rgba(255,255,255,0.05);
          border-color: rgba(255,255,255,0.1);
        }
        
        .nav-icon {
          font-size: 18px;
        }
        
        .not-found {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 60vh;
          text-align: center;
          gap: 1rem;
        }
        
        .not-found h1 {
          color: #f500b4;
          font-size: 3rem;
          margin: 0;
          font-family: "'Space Mono', monospace";
        }
        
        .not-found p {
          color: #6666a0;
          font-size: 1.2rem;
          margin: 0;
        }
        
        @media (max-width: 720px) {
          .nav-container {
            gap: 1rem;
            padding: 0.75rem 1rem;
          }
          
          .nav-link {
            padding: 0.5rem 1rem;
            font-size: 12px;
          }
          
          .nav-icon {
            font-size: 16px;
          }
        }
      `}</style>
    </Router>
  );
}
