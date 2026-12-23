import assert from "node:assert/strict";
import test from "node:test";
import {
  CLASS_FOLDER_NAME_MAX,
  CLASS_FOLDER_DEFAULT_COLOR_INDEX,
  CLASS_FOLDER_COLOR_OPTIONS,
  CLASS_FOLDER_DEFAULT_PURPOSE,
  CLASS_FOLDER_PURPOSES,
  classFolderPurposeLine,
  classFolderColorIndexForOrder,
  normalizeClassFolderColorIndex,
  normalizeClassFolderName,
  normalizeClassFolderPurpose,
  normalizeClassFolderPurposeLabel,
  CLASS_FOLDER_PURPOSE_LABEL_MAX,
} from "./types.ts";

test("강의 폴더 이름을 trim하고 1~80자로 제한한다", () => {
  assert.equal(normalizeClassFolderName("  1주차  "), "1주차");
  assert.equal(normalizeClassFolderName("가".repeat(CLASS_FOLDER_NAME_MAX)), "가".repeat(CLASS_FOLDER_NAME_MAX));
  assert.throws(() => normalizeClassFolderName("   "));
  assert.throws(() => normalizeClassFolderName("가".repeat(CLASS_FOLDER_NAME_MAX + 1)));
});

test("저장된 폴더 색상을 유지하고 기존 무색 데이터만 순서로 보정한다", () => {
  assert.deepEqual(CLASS_FOLDER_COLOR_OPTIONS, [6, 7, 8, 9, 2, 3, 4, 1, 0, 5]);
  assert.deepEqual(Array.from({ length: 12 }, (_, index) => classFolderColorIndexForOrder(index)), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1]);
  assert.equal(normalizeClassFolderColorIndex(4, 0), 4);
  assert.equal(normalizeClassFolderColorIndex(9, 0), 9);
  assert.equal(normalizeClassFolderColorIndex(10, 0), 0);
  assert.equal(normalizeClassFolderColorIndex(undefined, 11), 1);
  assert.equal(normalizeClassFolderColorIndex(undefined), CLASS_FOLDER_DEFAULT_COLOR_INDEX);
});

test("새 폴더의 기본 목적은 선택 안함이며 기존 목적은 유지한다", () => {
  assert.equal(CLASS_FOLDER_DEFAULT_PURPOSE, "none");
  assert.deepEqual(CLASS_FOLDER_PURPOSES, ["none", "qa", "feedback", "education", "brainstorming", "other"]);
  assert.equal(normalizeClassFolderPurpose("education"), "education");
  assert.equal(normalizeClassFolderPurpose("qa"), "qa");
  assert.equal(normalizeClassFolderPurpose("none"), "none");
  assert.equal(normalizeClassFolderPurpose(undefined), "none");
  assert.equal(normalizeClassFolderPurpose("campaign"), "none");
});

test("선택 안함은 이전 기타 이름과 AI 목적 문구를 남기지 않는다", () => {
  assert.equal(normalizeClassFolderPurposeLabel("none", "워크숍"), null);
  assert.equal(classFolderPurposeLine("none", "워크숍", "ko"), "");
  assert.equal(classFolderPurposeLine("none", null, "en"), "");
});

test("직접 입력한 카테고리 이름은 기타 목적에서만 trim해서 유지한다", () => {
  assert.equal(normalizeClassFolderPurposeLabel("other", "  사내 워크숍  "), "사내 워크숍");
  assert.equal(normalizeClassFolderPurposeLabel("other", "   "), null);
  assert.equal(normalizeClassFolderPurposeLabel("other", undefined), null);
  assert.equal(normalizeClassFolderPurposeLabel("education", "사내 워크숍"), null);
  assert.equal(
    normalizeClassFolderPurposeLabel("other", "가".repeat(CLASS_FOLDER_PURPOSE_LABEL_MAX + 5)),
    "가".repeat(CLASS_FOLDER_PURPOSE_LABEL_MAX)
  );
});
