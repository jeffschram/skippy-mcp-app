/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auditLog from "../auditLog.js";
import type * as contacts from "../contacts.js";
import type * as context from "../context.js";
import type * as feedback from "../feedback.js";
import type * as goals from "../goals.js";
import type * as googleConnections from "../googleConnections.js";
import type * as googleSync from "../googleSync.js";
import type * as learnedRules from "../learnedRules.js";
import type * as notes from "../notes.js";
import type * as prioritySignals from "../prioritySignals.js";
import type * as projects from "../projects.js";
import type * as rankings from "../rankings.js";
import type * as recurringEvents from "../recurringEvents.js";
import type * as search from "../search.js";
import type * as sourceItems from "../sourceItems.js";
import type * as suggestions from "../suggestions.js";
import type * as tasks from "../tasks.js";
import type * as voiceProfiles from "../voiceProfiles.js";
import type * as weeklyReviews from "../weeklyReviews.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auditLog: typeof auditLog;
  contacts: typeof contacts;
  context: typeof context;
  feedback: typeof feedback;
  goals: typeof goals;
  googleConnections: typeof googleConnections;
  googleSync: typeof googleSync;
  learnedRules: typeof learnedRules;
  notes: typeof notes;
  prioritySignals: typeof prioritySignals;
  projects: typeof projects;
  rankings: typeof rankings;
  recurringEvents: typeof recurringEvents;
  search: typeof search;
  sourceItems: typeof sourceItems;
  suggestions: typeof suggestions;
  tasks: typeof tasks;
  voiceProfiles: typeof voiceProfiles;
  weeklyReviews: typeof weeklyReviews;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
