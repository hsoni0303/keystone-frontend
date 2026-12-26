# keystone-frontend

The web frontend of [keystone-agents](https://github.com/hsoni0303/keystone-agents), made of parts. Take the whole app,
take some of its parts, or put single parts into a page of your own.

![A chat with a finished report beside it](docs/report.png)

## Start

You need Node.js 22.12 or newer and a running Keystone server:

```bash
npm install
npm run dev        # http://localhost:5173
```

It looks for the server at `http://127.0.0.1:8000`. For another address, a name or a user, write a file `.env.local`:

```bash
VITE_KEYSTONE_SERVER=http://localhost:8100
VITE_KEYSTONE_USER=ana
VITE_KEYSTONE_NAME=Harbour Lights
```

The server must let the page in. In the project's `keystone.yaml`:

```yaml
server:
  cors_origins: ["http://localhost:5173"]
```

No server yet? The [festival demo](https://github.com/hsoni0303/keystone-agents/tree/main/demo) has everything this
frontend shows.

## The parts

The chat is always there: asking, the answer with its tables, questions back to you, and approvals. The rest you choose:

| Part | What it is |
|---|---|
| `assistant` | One lasting chat with your assistant. What it learns while you are elsewhere stands there too |
| `helpers` | The agents at work on a question, side by side. Tell one something, or stop it alone |
| `activity` | Each step of an answer, with its time |
| `files` | What was made in the chat: charts, reports to read or download, small apps to use |
| `computer` | The agent's browser or screen, live. Take it over and give it back |
| `needs` | Everything that waits for you, from all chats |
| `away` | What was done while you were away, and what comes next |
| `agents` | Agents you make for yourself: what each does, which tools it may use. Try one before you keep it |
| `jobs` | Work that is done again and again: try it out, start, hold, change, stop |
| `folder` | Files you share with your agents, and what they save for you |
| `todos`, `notes`, `memory` | Your list, your notes, and what is remembered of you, to change or delete |
| `voice` | Speak instead of typing, and live calls: talk with the agents, hear the answer, and speak into it. Browsers give the microphone only to pages on `https` or `localhost` |

Attach files to a question, choose how thorough the answer should be, rate it, or have it read aloud. While an answer is
being made you can stop it, ask the next question (it waits in line), send words into the work, or have it answer now
with what it has.

## Choose what you want

**In the app.** Take a part out of the list in [`keystone.config.ts`](keystone.config.ts). A part whose feature is off
on the server hides by itself.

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

Others are `Activity`, `Agents`, `Assistant`, `Away`, `Computer`, `Files`, `Folder`, `Helpers`, `Jobs`, `Memory`,
`Needs`, `Notes`, and `App` for all of it. The package is not on npm yet: install it from a folder or from Git, and build it there.

## Make it yours

Colours, corners and the typeface stand at the top of [`src/style.css`](src/style.css), for light and dark.
[`keystone.config.ts`](keystone.config.ts) also holds the headers sent with each request (your sign-in goes there), the
questions an empty chat offers, and how each of your tools is called in the list of steps.

## Work on it

```bash
npm run check      # types and lint
npm test           # the reader of a run's events, on recorded runs
npm run build      # the app, in dist/app: files for any web server
```

## Not there yet

Sharing a chat, and sorting chats into channels. The server has both; this frontend has no buttons for them so far.
