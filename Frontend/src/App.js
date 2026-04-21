import React from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import Start from './pages/Start';
import Plan from './pages/Plan';
import Metric1 from './pages/Metric1';
import Metric2 from './pages/Metric2';
import LeftPanel from './pages/LeftPanel';
import './styles.css';

function Nav() {
  const tabs = [
    { to: '/', label: 'Start' },
    { to: '/plan', label: 'Plan' },
    { to: '/metric1', label: 'Metric1' },
    { to: '/metric2', label: 'Metric2' },
  ];

  return (
    <nav className="nav">
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.to === '/'}
          className={({ isActive }) => isActive ? 'nav-button active' : 'nav-button'}
        >
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function App() {
  return (
    <div className="app">
      <aside className="panel left">
        <LeftPanel />
      </aside>

      <div className="nav">
        <Nav />
      </div>

      <main className="main-area">
        <div>
            <Routes>
              <Route path="/" element={<Start />} />
              <Route path="/plan" element={<Plan />} />
              <Route path="/metric1" element={<Metric1 />} />
              <Route path="/metric2" element={<Metric2 />} />
              <Route path="*" element={<Start />} />
            </Routes>
        </div>
      </main>
 
    </div>
  );
}
