import home from "../../assets/icons/navigation/home.svg";
import shield from "../../assets/icons/navigation/shield.svg";
import transfer from "../../assets/icons/navigation/transfer.svg";
import check from "../../assets/icons/navigation/check.svg";
import close from "../../assets/icons/navigation/close.svg";
import accountNav from "../../assets/icons/navigation/account.svg";
import profileNav from "../../assets/icons/navigation/profile.svg";
import chevronRight from "../../assets/icons/navigation/chevron-right.svg";
import history from "../../assets/icons/navigation/history.svg";
import limits from "../../assets/icons/navigation/limits.svg";
import accountFeature from "../../assets/icons/feature/account.svg";
import profileFeature from "../../assets/icons/feature/profile.svg";
import emptyAccounts from "../../assets/icons/illustration/empty-accounts.svg";
import eye from "../../assets/icons/navigation/eye.svg";
import eyeOff from "../../assets/icons/navigation/eye-off.svg";
import question from "../../assets/icons/navigation/question.svg";
import arrowUpRight from "../../assets/icons/navigation/arrow-up-right.svg";
import arrowDownLeft from "../../assets/icons/navigation/arrow-down-left.svg";

export const navigationIcons = {
  shield,
  transfer,
  check,
  close,
  home,
  account: accountNav,
  profile: profileNav,
  history,
  limits,
  chevronRight,
  eye,
  eyeOff,
  question,
  arrowUpRight,
  arrowDownLeft,
} as const;
export const featureIcons = {
  account: accountFeature,
  profile: profileFeature,
} as const;
export const illustrations = { emptyAccounts } as const;
