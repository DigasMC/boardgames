import Image from "next/image";
import Link from "next/link";
import { Shuffle, Users } from "lucide-react";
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
        <div className="landing-nav-pill">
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
            <a href="#features">Features</a>
            <a href="#friends">Friends</a>
            <a href="#how-it-works">How it works</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Link href="/collection" className="landing-btn landing-btn--primary">
                Start
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden text-sm font-semibold text-[var(--color-ink-2)] no-underline transition-colors hover:text-[var(--color-ink)] sm:inline-flex"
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
            <h1>Calm shelf and scorepad for tonight.</h1>
            <p className="lead">
              Import BoardGameGeek, filter tonight&apos;s table, keep every score.
            </p>
            <div className="landing-hero-actions">
              {user ? (
                <Link
                  href="/collection"
                  className="landing-btn landing-btn--primary"
                >
                  Start
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="landing-btn landing-btn--primary"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/auth/signup"
                    className="landing-btn landing-btn--secondary"
                  >
                    Create a free account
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

        <section id="features" className="landing-section landing-section--muted">
          <div className="container">
            <div className="landing-head">
              <h2>Less fuss for the host. More play.</h2>
              <p className="lead">
                Quick to open, clear to scan, honest about what is on your shelf
                when the group arrives.
              </p>
            </div>

            <div className="landing-showcase">
              <article className="landing-stock">
                <h3>A shelf you can actually search</h3>
                <p>
                  Pull in owned games from BoardGameGeek, keep covers and ratings
                  close at hand, and stop guessing whether that midweight classic
                  still fits four players.
                </p>
                <div className="landing-chips" aria-hidden="true">
                  <span className="landing-chip">
                    <Users className="size-3.5" aria-hidden /> 4 players
                  </span>
                  <span className="landing-chip">Under 90 min</span>
                  <span className="landing-chip">Medium weight</span>
                  <span className="landing-chip landing-chip--signal">
                    <Shuffle className="size-3.5" aria-hidden /> Random game
                  </span>
                </div>
                <p>
                  Narrow the shelf to what tonight can actually finish, or let
                  chance break the deadlock.
                </p>
              </article>

              <div className="landing-split">
                <article className="landing-stock">
                  <h3>Sessions that stick around</h3>
                  <p>
                    Log who sat down, capture scores as you play, and keep a tidy
                    history of nights you would rather remember than reconstruct
                    from a crumpled pad.
                  </p>
                  <div className="landing-session-card">
                    <div>
                      <strong>Friday game night</strong>
                      <span>Scores saved, ready for next week</span>
                    </div>
                  </div>
                </article>

                <article className="landing-bgg">
                  <strong>Import once. Host often.</strong>
                  <p>
                    Game metadata comes from BoardGameGeek so player counts, play
                    times, and ratings stay familiar. Connect your BGG username,
                    merge owned titles into your collection, then filter and play:
                    no spreadsheet required.
                  </p>
                </article>
              </div>
            </div>
          </div>
        </section>

        <section id="friends" className="landing-section">
          <div className="container">
            <div className="landing-head">
              <h2>Friends at the table, not a pad.</h2>
              <p className="lead">
                Connect with the people you play with, share what is on your shelf
                when you choose, and keep a shared record of nights you hosted or
                joined.
              </p>
            </div>

            <div className="landing-rows">
              <article className="landing-row">
                <h3>Find and friend</h3>
                <p>
                  Search by username, name, or email. Send a request, accept when
                  it arrives, and keep your regulars one tap away for the next
                  session.
                </p>
              </article>
              <article className="landing-row">
                <h3>Seat friends or guests</h3>
                <p>
                  Add friends with their name and picture, or drop in a guest with
                  just a name. Team scoring when the game calls for it: you still
                  own the edits as host.
                </p>
              </article>
              <article className="landing-row">
                <h3>Profiles on your terms</h3>
                <p>
                  Go public to show your collection and play stats, or stay
                  private. When someone tags you in a session, it shows up in your
                  history, even if they hosted.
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

        <section
          id="how-it-works"
          className="landing-section landing-section--muted"
        >
          <div className="container">
            <div className="landing-head">
              <h2>Three steps to a quieter night.</h2>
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
                  times, and player counts come along for the ride.
                </p>
              </li>
              <li>
                <h3>Host and record</h3>
                <p>
                  Filter for tonight, invite friends or guests, start a session,
                  and keep the scores where you can find them next week.
                </p>
              </li>
            </ol>
          </div>
        </section>

        <section className="landing-section landing-section--band">
          <div className="container">
            <div className="landing-close">
              <h2>Ready for the next game night?</h2>
              <p>
                Set up your collection, invite the table, and leave the crumpled
                score sheets in the past.
              </p>
              <div className="landing-hero-actions">
                {user ? (
                  <Link
                    href="/collection"
                    className="landing-btn landing-btn--primary"
                  >
                    Start
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/auth/signup"
                      className="landing-btn landing-btn--primary"
                    >
                      Get started free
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
          </div>
        </section>
      </main>

      <SiteFooter className="py-12" />
    </div>
  );
}
