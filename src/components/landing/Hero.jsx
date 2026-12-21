import React from "react";
import { Link } from "react-router-dom";


import Reveal from "../ui/Reveal";
import Typewriter from "../ui/Typewriter";
import heroImg from "../../assets/hero.png";

export default function Hero() {
  return (
    <section className="hero hero--cinematic">
      <div className="container hero__inner">
        <div className="hero__content">
          <Reveal delay={80}>
            <h1 className="hero__title">
              <span className="hero__title-lead">Trade With</span>
              <span className="hero__title-accent">
                <Typewriter
                  text="More Clarity."
                  speed={100}
                  holdMs={2200}
                  eraseMs={55}
                  gapMs={500}
                />
              </span>
            </h1>
          </Reveal>

          <Reveal delay={120}>
            <p className="hero__subtitle">
              Explore 100+ global trading assets with fast execution and potential returns of up to 95%. Get started with a minimum deposit of just $1.
            </p>
          </Reveal>

          <Reveal delay={160}>
            <div className="hero__actions">
              <Link to="/auth" className="btn btn-primary hero__btn">
                <span>Create Your Account</span>
              </Link>

              <Link
                to="/online-trading"
                className="btn btn-ghost hero__btn"
              >
                <span>Explore the Platform</span>
              </Link>
            </div>
          </Reveal>

          <Reveal delay={200}>
            <p className="hero__disclaimer">
              Trading involves risk. Understand the risks before you begin.
            </p>
          </Reveal>
        </div>
      </div>

      <div className="hero__bg hero__bg--cinematic" aria-hidden="true">
        <div className="hero__visual">
          <div className="hero__slat-reveal" aria-hidden="true">
            <img src={heroImg} alt="" className="hero__slat-base" draggable="false" />
            {Array.from({ length: 12 }, (_, i) => (
              <img
                key={i}
                src={heroImg}
                alt=""
                className="hero__slat"
                style={{
                  "--slat-top": `${(i / 12) * 100}%`,
                  "--slat-bottom": `${((11 - i) / 12) * 100}%`,
                  "--slat-delay": `${i * 75}ms`,
                }}
                draggable="false"
              />
            ))}
          </div>
        </div>

        <span className="hero__bg-fade" />
      </div>
    </section>
  );
}
