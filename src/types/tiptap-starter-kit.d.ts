// @tiptap/starter-kit 3.32.x ships internal relative .d.ts paths that prevent TypeScript
// from resolving its bundled extensions' `declare module "@tiptap/core"` command augmentations.
// Importing the package entry points here restores full `ChainedCommands` typing.
import type {} from "@tiptap/extension-blockquote";
import type {} from "@tiptap/extension-bold";
import type {} from "@tiptap/extension-code";
import type {} from "@tiptap/extension-code-block";
import type {} from "@tiptap/extension-hard-break";
import type {} from "@tiptap/extension-heading";
import type {} from "@tiptap/extension-horizontal-rule";
import type {} from "@tiptap/extension-italic";
import type {} from "@tiptap/extension-link";
import type {} from "@tiptap/extension-list";
import type {} from "@tiptap/extension-strike";
import type {} from "@tiptap/extension-underline";
import type {} from "@tiptap/extensions";
