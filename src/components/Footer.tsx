import github from '../assets/GitHub-Mark-Light-32px.png'
import twitter from '../assets/TwitterLogo_white.png'
import youtube from '../assets/YouTube-social-icon_red_24px.png'

export default function Footer() {
  return (
    <footer className="o-footer u-container">
      <div>
        <a href="https://www.github.com/pontusstjerna">
          <img alt="See my GitHub" src={github} />
        </a>
        <a href="https://se.linkedin.com/pub/pontus-stjernstr%C3%B6m/106/aa9/403">
          <img
            alt="See my LinkedIn profile"
            src="https://static.licdn.com/scds/common/u/img/webpromo/btn_in_20x15.png"
          />
        </a>
        {/* SoundCloud's logo image is gone from their server, so this one is text. */}
        <a href="https://soundcloud.com/pontusstjernstr-m">SoundCloud</a>
        <a href="https://www.youtube.com/user/korvblaster">
          <img alt="See my YouTube" src={youtube} />
        </a>
        <a href="https://twitter.com/pontustjerna">
          <img className="twitter" alt="See my Twitter" src={twitter} />
        </a>
      </div>
      <p className="o-footer__copy">
        &copy; Copyright {new Date().getFullYear()} by Pontus.
      </p>
    </footer>
  )
}
