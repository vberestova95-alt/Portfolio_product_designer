import dsCard from '../assets/cases/ds-plugins-card.webp';
import dsManager from '../assets/cases/ds-plugins-manager.webp';
import catScreens from '../assets/cases/fluffy-chumb-v2-screens.webp';
import catInjections from '../assets/cases/fluffy-chumb/features/injection-map.webp';
import catHistory from '../assets/cases/fluffy-chumb/features/history.webp';
import catBuilder from '../assets/cases/fluffy-chumb/features/builder.webp';
import catTiles from '../assets/cases/fluffy-chumb/brand/07-tool-tiles.webp';
import cringeHome from '../assets/cases/design-cringe/01-glavnaya-fioletovaya.webp';
import cringeResult from '../assets/cases/design-cringe/04-rezultat-uzhas.webp';
import cringeLevels from '../assets/cases/design-cringe/02-personazhi-urovni.webp';
import spotlessBrush from '../assets/cases/spotless-brush.webp';
import spotlessUpload from '../assets/cases/spotless-upload.webp';
import geneticsContrast from '../assets/cases/genetics/genetics-audit-contrast.webp';
import passReward from '../assets/cases/betboom/detail-reward-deadline.webp';
import passProfile from '../assets/cases/betboom/entry-progress.webp';
import hubDark from '../assets/cases/betboom-hub/s3-hub-dark.webp';
import hubHomeDark from '../assets/cases/betboom-hub-home-dark.webp';
import kokocMain from '../assets/cases/kokoc-main-desktop.png';
import iquotoForm from '../assets/cases/iquoto-desktop.png';

import cringeShocked from '../assets/cases/design-cringe/04-rezultat-uzhas.webp';
import spotlessCard from '../assets/cases/spotless-card.webp';
import kokocTiles from '../assets/cases/kokoc-concept-2.png';
import yandexSources from '../assets/cases/yandex-cover-screens.png';

/*
 * The details the AI landing's swirl shows, by case: square pieces cut from
 * the case screenshots — a button, a chart, a row of chips, a progress bar —
 * so each circle reads as one piece of interface. `crop` is [left, top, side]
 * in the screenshot's own pixels.
 *
 * The first piece of each case is the one the big cube shows, so it is the
 * brightest corner of the interface (user, 2026-12-16).
 */
export const aiLandingDetails = {
  '/ds-plugins': [
    { src: dsManager, crop: [930, 440, 280] },
    { src: dsCard, crop: [660, 406, 300] },
    { src: dsManager, crop: [985, 410, 360] },
    { src: dsManager, crop: [10, 180, 280] },
  ],
  '/cat-app': [
    { src: catScreens, crop: [40, 200, 330] },
    { src: catScreens, crop: [1718, 340, 360] },
    { src: catInjections, crop: [152, 440, 600] },
    { src: catScreens, crop: [2590, 304, 380] },
    { src: catHistory, crop: [124, 493, 640] },
    { src: catBuilder, crop: [1770, 833, 700] },
    { src: catTiles, crop: [171, 21, 175] },
    { src: catBuilder, crop: [2618, 917, 680] },
    { src: catBuilder, crop: [88, 520, 680] },
  ],
  '/design-cringe': [
    { src: cringeShocked, crop: [118, 158, 175] },
    { src: cringeHome, crop: [37, 150, 300] },
    { src: cringeResult, crop: [37, 120, 300] },
    { src: cringeLevels, crop: [390, 20, 180] },
  ],
  '/spotless': [
    { src: spotlessCard, crop: [250, 200, 330] },
    { src: spotlessBrush, crop: [1360, 33, 360] },
    { src: spotlessBrush, crop: [479, 332, 400] },
    { src: spotlessUpload, crop: [599, 297, 460] },
    { src: spotlessBrush, crop: [1360, 352, 360] },
    { src: spotlessUpload, crop: [340, 650, 400] },
  ],
  '/genetics-audit': [
    { src: geneticsContrast, crop: [250, 800, 320] },
    { src: geneticsContrast, crop: [369, 341, 420] },
    { src: geneticsContrast, crop: [534, 161, 360] },
  ],
  '/betboom-pass': [
    { src: passReward, crop: [610, 240, 290] },
    { src: passReward, crop: [610, 230, 350] },
    { src: passReward, crop: [945, 240, 360] },
    { src: passProfile, crop: [420, 218, 300] },
    { src: passProfile, crop: [30, 570, 400] },
  ],
  // The two dark screens (user, 2026-12-16): the hub, then the profile.
  '/betboom-gamification-hub': [
    { src: hubDark, crop: [545, 600, 210] },
    { src: hubDark, crop: [0, 330, 780] },
    { src: hubHomeDark, crop: [278, 560, 516] },
    { src: hubDark, crop: [0, 900, 780] },
  ],
  '/kokoc-group': [
    { src: kokocTiles, crop: [448, 170, 252, 122] },
    { src: kokocMain, crop: [462, 963, 415] },
    { src: kokocMain, crop: [696, 214, 548] },
    { src: kokocMain, crop: [37, 963, 411] },
  ],
  '/iquoto': [
    { src: iquotoForm, crop: [840, 900, 500] },
    { src: iquotoForm, crop: [900, 846, 468] },
    { src: iquotoForm, crop: [900, 270, 468] },
    { src: iquotoForm, crop: [150, 1188, 333] },
  ],
  '/yandex-turkey': [
    { src: yandexSources, crop: [1060, 980, 540] },
  ],
};
