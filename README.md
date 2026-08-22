# Live Sports Tracker

A real-time score tracker for soccer and basketball, built to follow select leagues — Premier League, La Liga, and the NBA — with live scores, match status, and expandable team rosters.

## Overview

This app pulls live and upcoming match data for chosen leagues and displays it in a clean, dark-themed interface. Clicking on a team reveals its current roster, including player names, positions, and nationalities. Scores refresh automatically in the background, so the page always reflects the latest state of the game without needing a manual reload.

## Features

- **Live scores** for Premier League and La Liga soccer matches, refreshed every 15 seconds
- **NBA game tracking**, refreshed every 60 seconds
- **Expandable team rosters** — click any team name to see its players
- **Persistent game history** stored in a PostgreSQL database, so past results aren't lost between sessions
- **Responsive, dark-themed interface** with gradient accents and a soft ambient cursor glow

## Tech Stack

- **Framework**: Next.js (App Router)
- **Database**: PostgreSQL, hosted on Neon
- **ORM**: Prisma, using the driver adapter pattern for serverless compatibility
- **Data source**: TheSportsDB API
- **Styling**: Tailwind CSS
- **Deployment**: Vercel

## Leagues Tracked

| Sport | League |
|---|---|
| Soccer | Premier League |
| Soccer | La Liga |
| Basketball | NBA |

League selections are configurable and can be expanded to include additional competitions.

## Data Notes

Live in-game data availability varies by sport and league on the free tier of TheSportsDB. Soccer coverage is generally reliable; basketball live scores are less consistent, so the app falls back to scheduled/upcoming game data when live scores aren't available. Player rosters are static (bio-level) data rather than live, in-game statistics.

## Live Demo

Deployed on Vercel — scores update automatically as games progress.