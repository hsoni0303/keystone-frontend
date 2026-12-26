# keystone-frontend

The web frontend of [keystone-agents](https://github.com/hsoni0303/keystone-agents). Give it the address of your
server and it is ready: a chat with a board beside it, a personal assistant that works while you are away, live
calls, and the agents' browser to watch. Use the whole app, some of its parts, or single parts in a page of your own.

![The film: a team of agents at work, a swarm, bots that work together, scheduled work, and the rest](https://raw.githubusercontent.com/hsoni0303/keystone-travel-demo/main/docs/film.webp)

Filmed in the running demo; only the waits are cut. [The same with sound](https://github.com/hsoni0303/keystone-travel-demo/raw/main/docs/film.mp4) (3:53, 10 MB to download).

![A chat with an answer, and the table behind it on the board](docs/chat.png)

## Connect it to your server

You need Node.js 22.12 or newer and a Keystone project. No project yet? Take the
[travel desk](https://github.com/hsoni0303/keystone-travel-demo): it uses everything on this page, and has a tutorial.

**1. Let the page in.** In the project's `keystone.yaml`:

```yaml
server:
  cors_origins: ["http://localhost:5173"]
```

```bash
keystone serve -p your-project --port 8000
```

**2. Tell the page where the server is**, and start it:

```bash
git clone https://github.com/hsoni0303/keystone-frontend.git
cd keystone-frontend
cp .env.example .env.local     # the address of the server, a name, first questions
npm install
npm start                      # http://localhost:5173
```

That is all. The page asks the server what it can do (`GET /capabilities`) and shows only that. While you change its code,
use `npm run dev` instead: it shows each change at once, but is slower to use.

**3. Put it online.** `npm run build` writes plain files to `dist/app` for any web server. The values of `.env.local`
are built in, so set them first, and add the page's address to `cors_origins`.

**Sign-in.** On your own machine the server believes the name in `VITE_KEYSTONE_USER`. For other people,
[set `auth:`](https://github.com/hsoni0303/keystone-agents/blob/main/documentation/server-and-ui.md) on the server and
send your token from [`keystone.config.ts`](keystone.config.ts):

```ts
headers: async () => ({ authorization: `Bearer ${await yourToken()}` }),
```

## The parts

The chat is always there: ask, choose who answers and how thorough, add files, start deep research, and answer when an
agent asks back or wants a yes. Everything else is a part that you can take out.

| Part | What it is | Shown when `keystone.yaml` has |
|---|---|---|
| `assistant` | One lasting chat with a personal assistant. It works in the background and says here what came of it. Delete it in its menu, and it starts new | an agent with `role: assistant` |
| `agents` | Bots: lasting teammates that people make themselves, each with a job, its own chat, memory and page on the shared computer; group chats of several; and the agents of your project | `own_agents` |
| `jobs`, `away` | Work that repeats, and what was done while you were away | `standing` |
| `needs`, `requests` | Everything that waits for you, and what a colleague has to approve | always; kinds of requests in a pack |
| `projects` | Chats that share instructions, files and memory | `binders` |
| `folder`, `notes`, `todos` | Files, coloured notes and a list that you share with your agents | `folder`, `notes`, `todos` |
| `activity`, `helpers` | Who worked on an answer, as a graph that can be played again, and the helpers at work | always |
| `board` | Opens beside a chat as needed, each chat with its own. The answer stands in the chat; tables, charts, designs and small apps that back it up stand here, as the agent decides. Also pages you write together, and files shown as they are: PDF, Excel, Word, pictures | `artifacts`, `folder` |
| `sources` | Where an answer has its figures and claims from | always |
| `computer` | The agents' browser and screen, live beside the chat. Take it over, and give it back | an agent with `computer` |
| `voice` | Speak instead of typing, hear answers, and call an agent: type meanwhile, or make the call small and work on. Which models it needs: [Which model for what](https://github.com/hsoni0303/keystone-agents/blob/main/documentation/models.md) | `voice` |
| `skills`, `memory` | How you want work done, and what is remembered of you, in the settings | `skills`, `memory` |
| `settings` | Look, language, notifications, the browser, what agents may do without asking, mail and calendar accounts, and usage | always; accounts with `connectors`, usage with `spending` |

## Choose what you want

**In the app.** Take a part out of the list in [`keystone.config.ts`](keystone.config.ts).

**In a frame.** One part alone, in any page: `https://your-frontend/?only=jobs`. `chat` works too.

**In your own React app.** `npm run build:parts` writes them to `dist/parts`:

```jsx
import { Keystone, Chat, Todos } from 'keystone-frontend';
import 'keystone-frontend/style.css';

<Keystone server="https://agents.example.com" headers={() => ({ authorization: `Bearer ${token}` })}>
  <Chat />
  <Todos />
</Keystone>
```

[`src/index.ts`](src/index.ts) lists them all. The package is not on npm yet: install it from the folder.

## Make it yours

- **Colours, fonts, shadows:** at the top of [`src/style.css`](src/style.css), for light and dark. Most of the look
  follows from `--ks-accent`.
- **Characters:** each agent has one, and people can choose another. They are drawn in code, in
  [`src/ui/cast.tsx`](src/ui/cast.tsx).
- **Words:** how each of your tools is called in the list of steps, in [`keystone.config.ts`](keystone.config.ts).

## Work on it

```bash
npm run check      # types and lint
npm test           # the reader of a run's events, on recorded runs
```

`src/lib` talks to the server and keeps the state, `src/parts` has one file for each part, and `src/ui` the small
pieces they are made of.

The fonts are [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) and
[Young Serif](https://github.com/noirblancrouge/YoungSerif), both under the SIL Open Font License.
