import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { configure, type Config } from './lib/config';
import { client, useHere } from './lib/data';

/** Put it around the parts you use: `<Keystone server="https://…"><Chat /></Keystone>`. */
export function Keystone({ children, ...settings }: Config & { children: ReactNode }) {
  useState(() => configure(settings));
  return <QueryClientProvider client={client}><Here /><div className="ks contents">{children}</div></QueryClientProvider>;
}

function Here() {
  useHere();
  return null;
}
