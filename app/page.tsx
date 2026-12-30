import LiveScores from './components/LiveScores';
import CursorGlow from './components/CursorGlow';

export default function Home() {
  return (
    <main className="min-h-screen">
      <CursorGlow />
      <LiveScores />
    </main>
  );
}
