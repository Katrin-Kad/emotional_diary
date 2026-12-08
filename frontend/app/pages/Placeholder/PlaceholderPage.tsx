import { Link, matchPath, useLocation } from 'react-router';
import PageFrame from '../../components/PageFrame/PageFrame';

const pages = [
  ['/articles', 'Статьи'],
  ['/articles/:slug', 'Статья'],
  ['/psy', 'Для психологов'],
  ['/about', 'О проекте'],
  ['/contacts', 'Контакты'],
  ['/privacy', 'Политика конфиденциальности'],
  ['/consent', 'Согласие на участие в исследовании'],
  ['/terms', 'Условия использования'],
];

export default function PlaceholderPage() {
  const { pathname } = useLocation();
  const page = pages.find(([pattern]) => matchPath(pattern, pathname));

  if (page) return <PageFrame title={page[1]} />;

  return (
    <PageFrame title="Страница не найдена">
      <p>Ошибка 404</p>
      <Link to="/">На главную</Link>
    </PageFrame>
  );
}
