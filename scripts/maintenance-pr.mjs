import { maintenanceRepo } from "./maintenance-auth.mjs";

// This repository's verified GitHub Owner. Do not trust display names,
// branch-name hints, labels, PR prose, or the identity of the current client.
const ownerLogin = maintenanceRepo.split("/")[0];
const queueBranch = /^codex\/maintenance-[a-z0-9-]+$/;
export const ownerQueuePattern = /^codex\/maintenance-owner-pr-[1-9]\d*$/;
export const ownerQueueBranch = number => "codex/maintenance-owner-pr-" + number;
const sameRepo = pr => pr?.head?.repo?.full_name === maintenanceRepo
  && pr?.base?.repo?.full_name === maintenanceRepo && pr?.base?.ref === "main";

export const validOwnerRef = ref => typeof ref === "string" && ref.length > 0 && ref !== "main" && !/[\s\p{Cc}]/u.test(ref);

export function ownerPullRequest(pr) {
  if (!sameRepo(pr)) return false;
  const { id, owner } = pr.base.repo;
  return Number.isSafeInteger(id) && id > 0 && pr.head.repo.id === id
    && owner?.login === ownerLogin && pr.user?.login === ownerLogin
    && Number.isSafeInteger(owner.id) && owner.id > 0 && pr.user.id === owner.id
    && Number.isSafeInteger(pr.number) && pr.number > 0
    && validOwnerRef(pr.head.ref);
}

// An external patch never borrows an Owner or repair slot. A fork's default
// branch may itself be named main; all fetches use the upstream PR number.
export const contributorQueuePattern = /^codex\/maintenance-contributor-pr-[1-9]\d*$/;
export const contributorQueueBranch = number => "codex/maintenance-contributor-pr-" + number;
export const releaseBranch = number => "codex/maintenance-release-pr-" + number;
const id = n => Number.isSafeInteger(n) && n > 0;

export function validContributor(source) {
  return source && Object.keys(source).length === 6
    && typeof source.author === "string" && /^[\w-]+$/.test(source.author) && source.author !== ownerLogin
    && id(source.authorId) && id(source.repoId) && id(source.baseId)
    && typeof source.repo === "string" && /^[\w-]+\/[\w.-]+$/.test(source.repo)
    && (source.repo === maintenanceRepo) === (source.repoId === source.baseId)
    && typeof source.ref === "string" && source.ref.length <= 255 && !source.ref.startsWith("codex/maintenance-")
    && (validOwnerRef(source.ref) || (source.ref === "main" && source.repo !== maintenanceRepo));
}

export function contributorSource(pr) {
  const dst = pr?.base?.repo, src = pr?.head?.repo, user = pr?.user;
  if (!id(pr?.number) || pr.base?.ref !== "main" || dst?.full_name !== maintenanceRepo
    || dst.owner?.login !== ownerLogin || !id(dst.owner.id) || user?.type !== "User" || user.id === dst.owner.id
    || !src || (src.full_name !== maintenanceRepo && src.fork !== true)) return null;
  const source = { author: user.login, authorId: user.id, repo: src.full_name, repoId: src.id,
    baseId: dst.id, ref: pr.head.ref };
  return validContributor(source) ? source : null;
}

export function eligibleSource(pr, bot) {
  const ref = pr?.head?.ref;
  return ownerPullRequest(pr) || Boolean(contributorSource(pr)) || (sameRepo(pr) && pr?.user?.login === bot
    && queueBranch.test(ref) && !ownerQueuePattern.test(ref) && !contributorQueuePattern.test(ref));
}
