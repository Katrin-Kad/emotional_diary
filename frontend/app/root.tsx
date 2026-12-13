import { useEffect, useState } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from 'react-router';
import { Provider } from 'react-redux';
import { store } from './shared/store';
import type { CSSProperties } from 'react';
import { emotionCssVariables } from './shared/helpers/emotions';
import { VARIANT } from './shared/helpers/variant';
import { initMetrica, ym } from './shared/helpers/ym';
import './styles/tokens.css';
import '@fontsource/onest/300.css';
import '@fontsource/onest/400.css';
import '@fontsource/onest/500.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '@fontsource/montserrat-alternates/700.css';
import './app.css';

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" style={emotionCssVariables as CSSProperties}>
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
        <title>Аффекта</title>
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" type="image/png" sizes="32x32" href="/ghost-32.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/ghost-180.png" />
        <Meta />
        <Links />
      </head>
      <body>
        <noscript>
          <div>
            <img src="https://mc.yandex.ru/watch/109271946" style={{ position: 'absolute', left: -9999 }} alt="" />
          </div>
        </noscript>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function Root() {
  const [mounted, setMounted] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    initMetrica();
    setMounted(true);
    document.body.dataset.variant = VARIANT;
    console.log(
      `%c Affecta: вариант ${VARIANT.toUpperCase()} ${VARIANT === 'a' ? '(эмоциональный UI)' : '(нейтральный UI)'}`,
      'background:#4E87F2;color:#fff;padding:4px 10px;border-radius:6px;font-weight:bold',
    );
  }, []);

  useEffect(() => {
    if (mounted) ym('hit', pathname);
  }, [mounted, pathname]);

  return (
    <Provider store={store}>
      {mounted ? <Outlet /> : null}
    </Provider>
  );
}
