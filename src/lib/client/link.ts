/**
 * The link secret stays in this tab only (sessionStorage), so a shared computer
 * doesn't keep someone's page open for the next person.
 */
const KEY = "tpwmm-link";
export const rememberLink = (secret: string) => sessionStorage.setItem(KEY, secret);
export const currentLink = () => sessionStorage.getItem(KEY);
