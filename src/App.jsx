import { useState, useEffect } from 'react';
import { flushSync } from 'react-dom';
import Analytics from './components/Analytics';
import NotFound from './pages/NotFound/NotFound';
import Home from './pages/Home/Home';
import Header from './components/Header/Header';
import Footer from './components/Footer/Footer';
import MarkdownRenderer from './components/MarkdownRenderer/MarkdownRenderer';
import Tags from './pages/Tags/Tags';
import { loadPage, routeOf } from './router';
import siteConfig from './data/config.json';
import './styles/App.css';

const notFound = { status: '404', title: siteConfig.siteName };

function shouldIntercept(event) {
  return event.canIntercept
    && !event.hashChange
    && !event.formData
    && event.downloadRequest === null
    && event.navigationType !== 'reload'
    && routeOf(new URL(event.destination.url).pathname) !== null;
}

function trackPageView() {
  window.gtag?.('event', 'page_view', {
    page_location: window.location.href,
    page_title   : document.title,
  });
}

export default function App() {
  const [page, setPage] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    let latest = 0;

    const show = async (pathname, signal) => {
      const id   = ++latest;
      const next = await loadPage(pathname, signal).catch(() => notFound);

      if (id !== latest || signal.aborted) {
        return false;
      }

      document.title = next.title;
      flushSync(() => setPage(next));
      return true;
    };

    const onNavigate = event => {
      if (!shouldIntercept(event)) {
        return;
      }

      const { pathname } = new URL(event.destination.url);

      event.intercept({
        handler: async () => {
          const shown = await show(pathname, event.signal);

          if (shown && event.navigationType !== 'traverse') {
            trackPageView();
          }
        },
      });
    };

    const redirectedPath = new URLSearchParams(window.location.search).get('p');

    if (redirectedPath) {
      window.history.replaceState(null, '', redirectedPath);
    }

    show(window.location.pathname, controller.signal);
    window.navigation?.addEventListener('navigate', onNavigate);

    return () => {
      controller.abort();
      window.navigation?.removeEventListener('navigate', onNavigate);
    };
  }, []);

  const renderContent = () => {
    switch (page.status) {
      case 'loading':    return <div className="loading">Loading...</div>;
      case 'home':       return <Home posts={page.posts} />;
      case 'tags-cloud': return <Tags allPosts={page.posts} />;
      case 'post':       return <MarkdownRenderer post={page.post} />;
      default:           return <NotFound />;
    }
  };

  return (
    <>
      <Analytics />
      <div className="app-shell">
        <Header />
        <main className="main-container">
          {renderContent()}
        </main>
        <Footer />
      </div>
    </>
  );
}
