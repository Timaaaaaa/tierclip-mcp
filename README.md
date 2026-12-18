# Tierclip MCP

Let your AI assistant find satisfying background videos and save them to your computer. Gameplay, physics simulations, slime, kinetic sand, marble runs, cleaning and crafts: all vertical, ready to go under your clip in Shorts, TikTok and Reels.

Works with Claude Code, Claude Desktop, Cursor and any other app that supports [MCP](https://modelcontextprotocol.io).

## What you get

| | Without a key | With [Tierclip Lifetime](https://tierclip.com/#pricing) |
|---|---|---|
| Search the whole library and watch previews | yes | yes |
| Download videos (MP4, mostly 1080 × 1920; simulations are 720 px wide) | 1 sample: a simulation by [@sim.vid.first](https://www.instagram.com/sim.vid.first/) | 10 a day, any of them |

The daily limit resets at 00:00 UTC. Downloading the same video again on the same day doesn’t count twice.

## Install

You need [Node.js](https://nodejs.org) 20 or newer and git.

**Claude Code**

```sh
claude mcp add tierclip -- npx -y github:Timaaaaaa/tierclip-mcp
```

With a Lifetime key:

```sh
claude mcp add tierclip -e TIERCLIP_KEY=your-key -- npx -y github:Timaaaaaa/tierclip-mcp
```

**Claude Desktop, Cursor and others**

Add this to the app’s MCP settings (`claude_desktop_config.json` for Claude Desktop, `~/.cursor/mcp.json` for Cursor):

```json
{
  "mcpServers": {
    "tierclip": {
      "command": "npx",
      "args": ["-y", "github:Timaaaaaa/tierclip-mcp"],
      "env": { "TIERCLIP_KEY": "your-key" }
    }
  }
}
```

Leave `TIERCLIP_KEY` out to try it without a key. Your key is in the email you got after paying, and in the studio when you click your plan.

## Try asking

- “Find three marble run backgrounds on Tierclip and show me the previews.”
- “Download the free Tierclip sample and put it under my clip.mp4 with ffmpeg, half and half.”
- “How many Tierclip downloads do I have left today?”

## Tools

| Tool | What it does |
|---|---|
| `search_backgrounds` | Finds videos by words or category and returns ids and previews |
| `download_background` | Saves one video as MP4 and returns its path and the credit line, if one is needed |
| `account_status` | Shows your plan and how many downloads are left today |

## Settings

| Variable | Meaning |
|---|---|
| `TIERCLIP_KEY` | Your Lifetime key. Treat it like a password |
| `TIERCLIP_FOLDER` | Where videos are saved. Default: `Downloads/Tierclip` |

## Privacy

The server sends Tierclip the id of the video you ask for and your key, and nothing else. Your own clips never leave your computer.

## License

The code is under the [MIT license](LICENSE). The videos are not: they are covered by the [Tierclip footage license](https://tierclip.com/license). Use them in your own videos, including monetised ones, but don’t share or resell the files. Some videos need a credit line in your description; the server gives you the text.

The games in the library belong to their publishers. Tierclip is not an official product of these games and is not approved by or associated with their publishers.

Is this your content and you want it removed? Write to support@tierclip.com.
