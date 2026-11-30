import { useEffect, useState } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router';
import { Provider } from 'react-redux';
import { store } from './shared/store';
import { VARIANT } from './shared/helpers/variant';
import './app.css';

const YM_INIT_SCRIPT = `
(function(m,e,t,r,i,k,a){
  m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
  m[i].l=1*new Date();
  for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}
  k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
})(window,document,'script','https://mc.yandex.ru/metrika/tag.js?id=109271946','ym');
ym(109271946,'init',{ssr:true,webvisor:true,clickmap:true,ecommerce:"dataLayer",referrer:document.referrer,url:location.href,accurateTrackBounce:true,trackLinks:true});
var _ab = document.cookie.split('; ').find(function(r){ return r.startsWith('ab='); });
_ab = _ab ? _ab.split('=')[1] : 'unknown';
ym(109271946,'userParams',{ ab_variant: _ab });
ym(109271946,'params',{ ab_variant: _ab });
`;

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Affecta</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inria+Sans:wght@700&family=Jost:wght@300;400;500&family=Koh+Santepheap&display=swap"
          rel="stylesheet"
        />
        <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: YM_INIT_SCRIPT }} />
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

  useEffect(() => {
    setMounted(true);
    document.body.dataset.variant = VARIANT;
    console.log(
      `%c Affecta: вариант ${VARIANT.toUpperCase()} ${VARIANT === 'a' ? '(эмоциональный UI)' : '(нейтральный UI)'}`,
      'background:#4E87F2;color:#fff;padding:4px 10px;border-radius:6px;font-weight:bold',
    );
  }, []);

  return (
    <Provider store={store}>
      {mounted ? <Outlet /> : null}
    </Provider>
  );
}
