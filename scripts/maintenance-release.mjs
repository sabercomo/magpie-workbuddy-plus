import { isDeepStrictEqual } from "node:util";

const sha = /^[a-f0-9]{40}$/;
const patch = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function need(ok, reason) {
  if (!ok) throw new Error(reason);
}

export function releaseNotes(tag, zh, en) {
  const section = (text, heading) => {
    const lines = text.split(/\r?\n/);
    const start = lines.indexOf(heading);
    if (start === -1) return "";
    const end = lines.findIndex((line, i) => i > start && /^(?:\*\*v\d|<\/details>|#)/.test(line));
    return lines.slice(start + 1, end === -1 ? undefined : end).join("\n").trim();
  };
  const cn = section(zh, "**" + tag + " 变更**"), english = section(en, "**" + tag + " changes**");
  need(cn && english && cn.length + english.length < 8_000, "the final tree needs both version notes");
  return cn + "\n\n## English\n\n" + english;
}

export function releaseCommit(receipt, row, actor) {
  need(receipt && Number.isSafeInteger(receipt.pr) && receipt.pr > 0 && patch.test(receipt.version ?? "")
    && sha.test(receipt.head ?? "") && sha.test(receipt.base ?? "") && receipt.head !== receipt.base
    && receipt.actor === actor, "no trusted approval receipt for an install-bot patch");
  const pr = row.pr;
  need(pr?.number === receipt.pr && pr.user?.login === actor && pr.merged === true && pr.merged_by?.login === actor
    && pr.head?.sha === receipt.head && pr.base?.ref === "main" && sha.test(pr.merge_commit_sha ?? "")
    && row.commit === pr.merge_commit_sha && row.parent === receipt.base && row.sameTree === true
    && row.package?.name === "magpie-workbuddy-plus" && row.package.version === receipt.version,
  "the reviewed patch does not match the final protected merge");
  return row.commit;
}

export async function guardedRelease(receipt, actor, io) {
  const tag = "v" + receipt.version;
  const read = () => io.snapshot(receipt.pr, tag);
  const initial = await read();
  const commit = releaseCommit(receipt, initial, actor);
  function check(row) {
    need(releaseCommit(receipt, row, actor) === commit, "merge changed during release");
    need(row.tag == null || row.tag === commit, "release tag already points elsewhere");
    if (row.release != null) need(row.tag === commit && row.release.tag_name === tag
      && row.release.author?.login === actor && row.release.draft === false && row.release.prerelease === false,
    "existing release is not the expected final bot release");
  }
  check(initial);
  if (initial.release == null) {
    need(initial.main === commit && initial.pendingRuntime === false && initial.priorReleaseKnown === true,
      "main moved or earlier unpublished runtime changes need review");
    const body = releaseNotes(tag, initial.zh, initial.en);
    await io.offlineTest(commit);
    if (!isDeepStrictEqual(await read(), initial)) {
      // Another run might have finished. Reconcile on the next turn, never
      // issue another write from stale release state.
      throw new Error("release state changed during final tests; reconcile the same version");
    }
    if (initial.tag == null) await io.createTag(tag, commit);
    const beforeRelease = await read();
    check(beforeRelease);
    need(beforeRelease.main === commit && beforeRelease.tag === commit && beforeRelease.release == null,
      "tag, main or release changed; reconcile the same version");
    await io.publish(tag, commit, body);
  }
  const published = await read();
  check(published);
  need(published.release != null, "GitHub Release creation is not confirmed");
  const npm = await io.verifyNpm(tag, commit);
  return { tag, commit, release: published.release.html_url, npm };
}
