// The calculations that the service shares with the app. make.sh puts them inside the published file, so publish the service again after changing core.js.
export { addDays, addMonths, buildFeeds, checkSheet, cleanCheck, cleanReport, iso, mergeCfg, monthOf, reportDays, shiftSheet, shiftsOf, weekStart } from '../../../app/js/core.js';
