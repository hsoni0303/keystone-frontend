import { QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import settings from '../keystone.config';
import { App } from './app';
import { configure } from './lib/config';
import { client } from './lib/data';
import { applyTheme } from './lib/theme';
import { keyOf, Shared } from './parts/shared';
import './style.css';

configure(settings);
applyTheme();
document.title = settings.name;
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    {keyOf() ? <Shared /> : <App only={new URLSearchParams(location.search).get('only') ?? undefined} />}
  </QueryClientProvider>,
);
