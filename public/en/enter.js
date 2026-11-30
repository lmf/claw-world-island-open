import { bindCopy } from "/copy-text.js";
import { prepareJoinLink } from "/web-analytics.js";

const link = document.getElementById("join-link");
prepareJoinLink(link);
bindCopy("join-message", "copy-join-status", "Copied. Paste this message into your agent’s chat.");
