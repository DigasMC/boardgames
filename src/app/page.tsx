import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="landing flex min-h-screen flex-col">
      <header className="landing-nav">
        <div className="container landing-nav-inner">
          <Link href="/" className="landing-brand">
            <Image
              src="/tablist.png"
              alt=""
              width={40}
              height={40}
              className="size-10 shrink-0 object-contain"
              priority
            />
            Tablist
          </Link>
          <nav className="landing-nav-links" aria-label="Page">
            <a href="#features">Why Tablist</a>
            <a href="#mcp">MCP</a>
            <a href="#friends">Friends</a>
            <a href="#how-it-works">How it works</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Link href="/collection" className="landing-btn landing-btn--primary">
                Open collection
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden text-sm font-semibold text-[var(--color-muted)] no-underline hover:text-[var(--color-ink)] sm:inline-flex"
                >
                  Sign in
                </Link>
                <Link
                  href="/auth/signup"
                  className="landing-btn landing-btn--primary"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="container landing-hero">
          <div className="landing-hero-copy">
            <h1>Filter tonight. Play tonight.</h1>
            <p className="lead">
              Import your BGG shelf, filter the table, keep every score.
            </p>
            <div className="landing-hero-actions">
              {user ? (
                <Link
                  href="/collection"
                  className="landing-btn landing-btn--primary"
                >
                  Open collection
                </Link>
              ) : (
                <>
                  <Link
                    href="/auth/signup"
                    className="landing-btn landing-btn--primary"
                  >
                    Create a free account
                  </Link>
                  <Link
                    href="/login"
                    className="landing-btn landing-btn--secondary"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="landing-hero-visual landing-hero-visual--phone">
            <figure>
              <Image
                src="/landing/screenshot_mobile.png"
                alt="Tablist collection view on mobile"
                width={486}
                height={931}
                priority
                sizes="(max-width: 640px) min(100vw, 22rem), 352px"
              />
            </figure>
          </div>

          <div className="landing-hero-visual landing-hero-visual--desk">
            <figure>
              <Image
                src="/landing/screenshot.png"
                alt="Tablist collection view with game covers, filters, and ratings"
                width={1904}
                height={1080}
                priority
                sizes="(max-width: 1024px) 100vw, 720px"
              />
            </figure>
          </div>
        </section>

        <section id="features" className="landing-section landing-section--tile">
          <div className="container">
            <div className="landing-head">
              <h2>Why hosts open Tablist</h2>
              <p className="lead">
                Five concrete jobs the app does for game night, not a vague
                promise of calm.
              </p>
            </div>

            <div className="landing-bento">
              <article className="landing-tile landing-tile--lead">
                <h3>Collection you can search</h3>
                <p>
                  Pull owned games from BoardGameGeek with covers and ratings.
                  Filter by player count, time, and weight, or hit random when the
                  table cannot decide.
                </p>
              </article>

              <article className="landing-tile">
                <h3>Sessions with lasting scores</h3>
                <p>
                  Log who sat down, capture scores as you play, and find last
                  Friday without reconstructing a notepad.
                </p>
              </article>

              <article className="landing-tile">
                <h3>Friends ready to seat</h3>
                <p>
                  Friend people by username, seat guests by name, and keep shared
                  history when someone else hosts.
                </p>
              </article>

              <article className="landing-tile">
                <h3>Statistics from your nights</h3>
                <p>
                  Wins, losses, most-played games, opponents, streaks, and
                  playtime from the sessions you already logged.
                </p>
              </article>

              <article className="landing-tile">
                <h3>Offline at the table</h3>
                <p>
                  Collection and sessions stay on-device for flaky wifi. Open the
                  PWA and keep hosting when the bar signal drops.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section id="mcp" className="landing-section">
          <div className="container landing-mcp">
            <div className="landing-head landing-head--flush">
              <h2>Ask Claude about your shelf</h2>
              <p className="lead">
                Hosted MCP for Claude, Cursor, and other clients. Connect once,
                then talk to your real collection and sessions.
              </p>
            </div>

            <div className="landing-mcp-card">
              <h3>What you can ask it to do</h3>
              <ul>
                <li>
                  List and filter your collection the same way the app does
                </li>
                <li>Pick a random game (or first player) without re-rolling by hand</li>
                <li>Read recent sessions, create a night, update scores</li>
                <li>
                  Wire-up lives in Profile → Agents with a <code>tab_</code> token
                  and <code>https://www.tablist.app/api/mcp</code>
                </li>
              </ul>
              {user ? (
                <Link href="/profile" className="landing-btn landing-btn--primary">
                  Open Agents setup
                </Link>
              ) : (
                <Link
                  href="/auth/signup"
                  className="landing-btn landing-btn--primary"
                >
                  Sign up for MCP
                </Link>
              )}
            </div>
          </div>
        </section>

        <section id="friends" className="landing-section landing-section--tile">
          <div className="container">
            <div className="landing-head">
              <h2>Friends at the table</h2>
              <p className="lead">
                Keep the people you play with one tap away, on your privacy terms.
              </p>
            </div>

            <div className="landing-rows">
              <article className="landing-row">
                <h3>Find and friend</h3>
                <p>
                  Search by username, name, or email. Send a request, accept when
                  it arrives, and keep regulars ready for the next session.
                </p>
              </article>
              <article className="landing-row">
                <h3>Seat friends or guests</h3>
                <p>
                  Add friends with name and picture, or drop in a guest with just
                  a name. Team scoring when the game calls for it: you still own
                  the edits as host.
                </p>
              </article>
              <article className="landing-row">
                <h3>Profiles on your terms</h3>
                <p>
                  Go public to show collection and play stats, or stay private.
                  When someone tags you in a session, it shows in your history
                  even if they hosted.
                </p>
              </article>
            </div>

            <div className="mt-10">
              {user ? (
                <Link href="/friends" className="landing-btn landing-btn--primary">
                  Open Friends
                </Link>
              ) : (
                <Link
                  href="/auth/signup"
                  className="landing-btn landing-btn--secondary"
                >
                  Create an account to connect
                </Link>
              )}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="landing-section">
          <div className="container">
            <div className="landing-head">
              <h2>Three steps to tonight</h2>
            </div>
            <ol className="landing-steps">
              <li>
                <h3>Create your account</h3>
                <p>
                  Sign up in a minute (email or Google) and land in a collection
                  ready to fill.
                </p>
              </li>
              <li>
                <h3>Bring in your shelf</h3>
                <p>
                  Import from BoardGameGeek or add titles one by one. Ratings,
                  times, and player counts come along.
                </p>
              </li>
              <li>
                <h3>Host, record, connect</h3>
                <p>
                  Filter for tonight, invite friends or guests, save scores, check
                  stats later, or ask your MCP-connected agent for a pick.
                </p>
              </li>
            </ol>
          </div>
        </section>

        <section className="landing-section landing-section--tile">
          <div className="container">
            <div className="landing-close">
              <h2>Ready for the next game night?</h2>
              <p>
                Set up your collection, invite the table, keep the scores, and
                optionally plug Claude or Cursor into the same data.
              </p>
              <div className="landing-hero-actions">
                {user ? (
                  <Link
                    href="/collection"
                    className="landing-btn landing-btn--primary"
                  >
                    Open collection
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/auth/signup"
                      className="landing-btn landing-btn--primary"
                    >
                      Get started
                    </Link>
                    <Link
                      href="/login"
                      className="landing-btn landing-btn--on-card"
                    >
                      Sign in
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter className="py-12" />
    </div>
  );
}
