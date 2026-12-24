import posthog from 'posthog-js';
import Nav from './components/Nav';
import About from './components/sections/About';
import Contact from './components/sections/Contact';
import Hero from './components/sections/Hero';
import Path from './components/sections/Path';
import Projects from './components/sections/Projects';
import { useI18n } from './i18n';

function App() {
  const { t } = useI18n();

  return (
    <>
      <a
        href="#projects"
        onClick={() => posthog.capture('skip_link_clicked')}
        className="fixed top-3 left-3 z-50 opacity-0 pointer-events-none rounded-md bg-ink px-4 py-3 font-semibold text-paper focus:pointer-events-auto focus:opacity-100"
      >
        {t.nav.skip}
      </a>
      <Nav />
      <main>
        <Hero />
        <Projects />
        <Path />
        <About />
        <Contact />
      </main>
    </>
  );
}

export default App;
