import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canSeePrivateProfilePlaceholder,
  canViewProfile,
} from "./visibility";

const owner = "owner-id";
const friend = "friend-id";
const stranger = "stranger-id";

describe("canViewProfile", () => {
  it("lets the owner see a private profile", () => {
    assert.equal(
      canViewProfile({
        viewerId: owner,
        ownerId: owner,
        isPublic: false,
        areFriends: false,
      }),
      true
    );
  });

  it("lets the owner see a public profile", () => {
    assert.equal(
      canViewProfile({
        viewerId: owner,
        ownerId: owner,
        isPublic: true,
        areFriends: false,
      }),
      true
    );
  });

  it("lets an accepted friend see a private profile", () => {
    assert.equal(
      canViewProfile({
        viewerId: friend,
        ownerId: owner,
        isPublic: false,
        areFriends: true,
      }),
      true
    );
  });

  it("lets an accepted friend see a public profile", () => {
    assert.equal(
      canViewProfile({
        viewerId: friend,
        ownerId: owner,
        isPublic: true,
        areFriends: true,
      }),
      true
    );
  });

  it("hides a private profile from a signed-in non-friend", () => {
    assert.equal(
      canViewProfile({
        viewerId: stranger,
        ownerId: owner,
        isPublic: false,
        areFriends: false,
      }),
      false
    );
  });

  it("lets a signed-in non-friend see a public profile", () => {
    assert.equal(
      canViewProfile({
        viewerId: stranger,
        ownerId: owner,
        isPublic: true,
        areFriends: false,
      }),
      true
    );
  });

  it("hides a private profile from a signed-out visitor", () => {
    assert.equal(
      canViewProfile({
        viewerId: null,
        ownerId: owner,
        isPublic: false,
        areFriends: false,
      }),
      false
    );
  });

  it("lets a signed-out visitor see a public profile", () => {
    assert.equal(
      canViewProfile({
        viewerId: null,
        ownerId: owner,
        isPublic: true,
        areFriends: false,
      }),
      true
    );
  });
});

describe("canSeePrivateProfilePlaceholder", () => {
  it("shows a private placeholder to a signed-in non-friend", () => {
    assert.equal(
      canSeePrivateProfilePlaceholder({
        viewerId: stranger,
        ownerId: owner,
        isPublic: false,
        areFriends: false,
      }),
      true
    );
  });

  it("does not show a private placeholder to a signed-out visitor", () => {
    assert.equal(
      canSeePrivateProfilePlaceholder({
        viewerId: null,
        ownerId: owner,
        isPublic: false,
        areFriends: false,
      }),
      false
    );
  });

  it("does not show a private placeholder to a friend", () => {
    assert.equal(
      canSeePrivateProfilePlaceholder({
        viewerId: friend,
        ownerId: owner,
        isPublic: false,
        areFriends: true,
      }),
      false
    );
  });
});
