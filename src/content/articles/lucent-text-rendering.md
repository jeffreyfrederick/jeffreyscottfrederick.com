---
title: 'Lucent: Rethinking How Linux Renders Text'
description: 'An independent text rendering engine for Linux, developed through pixel-level analysis of macOS typography and integrated into the Omarchy desktop.'
date: 2026-12-21
tags: ['Linux', 'Rust', 'Typography', 'Graphics', 'Performance']
---

I've always cared about the way text looks on a screen. It's one of those details that immediately changes how an operating system feels, even when you can't quite put your finger on why.

After moving to Omarchy, I kept coming back to something I'd noticed for years: text on macOS has a particular quality that I struggled to reproduce on Linux. The edges are smooth without feeling excessively soft. Strokes have a natural, consistent weight. Small text almost looks painted onto the display.

I experimented with fonts, hinting, antialiasing and Fontconfig settings. I could make Linux text look different, and sometimes better, but I couldn't reliably reproduce what I was seeing on the Mac.

Eventually, I stopped trying to tune the existing renderer and started asking a different question: what would it take to build another one?

That question became **Lucent**, an independent text rendering engine written in Rust, with Omarchy as its first target desktop.

The objective is simple to describe and much harder to implement: bring the typographic quality I enjoy on macOS to Linux, without sacrificing the performance or flexibility that makes Linux appealing in the first place.

## Establishing a reference

Before building a renderer, I needed a way to measure the problem.

I set up three machines with distinct responsibilities: my Ryzen desktop as the development host, an isolated Omarchy virtual machine for Linux engineering and integration, and an M1 Mac mini as the macOS reference environment.

The VM was important because I wanted to work on Lucent without modifying the operating system I used every day. The Mac was equally important because it gave me a real CoreText and Core Graphics environment, rather than relying on screenshots found online or subjective comparisons between different displays.

The first tests used Omarchy's default font families: Liberation Sans, Liberation Serif and JetBrainsMono Nerd Font. For each cross-platform comparison, the harnesses used identical font bytes, glyph IDs, positions, pixel sizes, foreground colors and backgrounds.

A Swift reference harness rendered on macOS. A Rust harness produced the Linux baseline with FreeType. Both exported lossless images and metadata, including glyph positions and advances. A comparator checked that the inputs actually matched before calculating pixel errors.

The first successful test was deliberately small: a single capital H and the string *Hamburgefontsiv*.

Both platforms reproduced their own captures exactly across repeated runs. More surprisingly, the shaped-string glyph sequences and total advances were identical. The largest horizontal positioning difference was less than six thousandths of a pixel.

Yet the images were visibly different.

| Initial 14 px control | macOS | FreeType |
| --- | ---: | ---: |
| Visible ink pixels, H | 58 | 44 |
| Visible ink pixels, text string | 702 | 556 |
| Total shaped-string advance | 105.827148 px | 105.827148 px |

<figure class="chart"><figcaption class="chart__caption">Visible ink pixels at 14 px, same glyphs at the same positions</figcaption><div class="chart__group"><p class="chart__group-title">Capital H</p><div class="chart__row chart__row--reference" style="--value: 1.0000"><span class="chart__label">macOS</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">58</span></div><div class="chart__row chart__row--baseline" style="--value: 0.7586"><span class="chart__label">FreeType</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">44</span></div></div><div class="chart__group"><p class="chart__group-title">Hamburgefontsiv</p><div class="chart__row chart__row--reference" style="--value: 1.0000"><span class="chart__label">macOS</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">702</span></div><div class="chart__row chart__row--baseline" style="--value: 0.7920"><span class="chart__label">FreeType</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">556</span></div></div><p class="chart__note">Each group has its own scale. Both platforms produced identical glyph sequences and total advances.</p></figure>

For the string, FreeType produced approximately 19.3% less integrated darkness than macOS. Even the isolated H differed despite being drawn at the same position with the same glyph ID.

This established that the problem wasn't simply font selection or letter spacing. The rasterization pipeline itself was producing different results.

It also exposed a weakness in whole-image similarity metrics. Large amounts of blank background can make two images appear almost identical statistically while their text is substantially different. From then on, I treated the union of the two images' occupied pixels as a separate measurement region.

## Looking beyond font smoothing

The early experiments explored hinting policies, fractional pixel placement, contour expansion, edge coverage and nonlinear compositing. I built larger test sets that isolated individual variables: glyph size, horizontal and vertical phase, light and dark backgrounds, and intermediate foreground colors.

Some of these experiments produced visually convincing results. Others scored better numerically while looking worse in actual text. A correction that worked for one glyph could fail on another, and an adjustment that looked good on white could become too heavy on a dark background.

Lucent Studio grew out of that process. It became a visual workbench for viewing FreeType, Lucent and captured macOS output side by side, with native-resolution text, magnification and absolute pixel differences.

<figure class="figure"><img src="/articles/lucent/lucent-studio-comparison.webp" width="905" height="416" loading="lazy" decoding="async" alt="Lucent Studio showing three columns, FreeType Default, Lucent Native and macOS Captured, each rendering the sentence &quot;Morning light fell across the table by the window.&quot; at native size above a 4× magnified view of the words &quot;Morning light&quot;."><figcaption class="figure__caption">Lucent Studio: FreeType, Lucent Native and captured macOS output side by side, with a 4× magnified view below.</figcaption></figure>

The turning point was moving beyond empirical curve fitting and investigating the rendering pipeline directly.

Using static binary analysis and runtime measurements on the Mac, the research identified several behaviors that mattered at small text sizes:

- Horizontal glyph placement can follow a size-dependent fractional-pixel phase grid.
- Foreground-dependent outline expansion influences stroke appearance.
- Vertical alignment and outline fitting alter the geometry before coverage is calculated.
- Curves become polygonal segments whose subdivision and rounding affect individual pixels.
- Coverage generation operates on a fixed-point coordinate lattice, followed by carefully defined integer compositing.

One of the more interesting measurements was a change from four horizontal phases to three at 12 pixels. Another was the use of a 1/4096-pixel coordinate scale within measured geometry operations.

These weren't merely aesthetic settings. Changing the order of rounding, curve subdivision or edge integration could alter the final coverage value of an individual pixel.

The research used observable behavior and intermediate measurements to guide an independent implementation. Lucent does not ship Apple's rendering code, disassembly, or captured glyph bitmaps.

## Building the Native engine

The result of that investigation was Lucent Native, the independent rasterizer at the center of the project.

Its pipeline starts with the actual selected font, not an image of a character. It receives positioned glyphs, extracts their outlines, applies the rendering policy, generates coverage masks and composites the result onto the destination.

The implementation grew to include directional contour expansion, size-dependent geometry, fractional placement, curve extrema and subdivision, contour normalization, fixed-point scan conversion, and foreground-sensitive compositing.

Getting the small details right was a large part of the work. In one white-on-dark glyph test, changing a vertical edge clamp from 4096 to 4095 was necessary to match the expected pixel value. In another, preserving a tiny curve segment near an extrema root was required to reproduce the native coverage.

Those differences are easy to dismiss in isolation. Across an entire alphabet, however, they accumulate into the way text actually feels.

By the end of the Native rendering development milestone, the isolated Edges and M4 suites reproduced every tested pixel of **80,800 reference draws**.

A separate real-text acceptance suite, held out from Native's development work, produced the following results:

| Font family | Exact occupied-pixel equality |
| --- | ---: |
| Liberation Sans | 99.9265% |
| Liberation Serif | 99.5556% |
| JetBrainsMono Nerd Font | 99.1334% |
| **Overall** | **99.5318%** |

<figure class="chart"><figcaption class="chart__caption">Occupied pixels that differ from macOS, per 10,000</figcaption><div class="chart__group"><p class="chart__group-title">Real-text acceptance suite, Lucent Native</p><div class="chart__row chart__row--lucent" style="--value: 0.0848"><span class="chart__label">Liberation Sans</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">7.3</span></div><div class="chart__row chart__row--lucent" style="--value: 0.5128"><span class="chart__label">Liberation Serif</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">44.4</span></div><div class="chart__row chart__row--lucent" style="--value: 1.0000"><span class="chart__label">JetBrainsMono Nerd Font</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">86.7</span></div><div class="chart__row chart__row--lucent" style="--value: 0.5403"><span class="chart__label">Overall</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">46.8</span></div></div><p class="chart__note">Derived from the exact-equality percentages in the table above. Lower is closer to macOS.</p></figure>

That suite contained 1,176 captures across six regular and bold faces. Of 893,882 occupied pixels, 889,697 matched exactly. The mean absolute channel error was approximately 0.0164 on an 8-bit scale.

There is an important distinction here: pixel equality is not the same as complete image equality. Only 631 of those 1,176 entire frames were exact. The isolated suites also contain repeated phase draws, rather than 80,800 wholly distinct glyph images. These results demonstrate extremely close agreement for the tested conditions, not a universal claim of pixel-perfect CoreText equivalence.

The gratifying part was seeing the visual comparison finally become difficult to distinguish at normal reading size. After spending so much time staring at individual pixels, I could simply read the text and recognize the quality I had been aiming for.

## Moving beyond a research prototype

A renderer that only understands a handful of carefully selected fonts isn't particularly useful as part of an operating system.

Lucent's application architecture therefore moved away from the original fixed test fixtures. The v2 interface accepts an actual resolved font instance and positioned glyphs, including collection indices and variable-font design coordinates. It uses established open-source font parsing and shaping components rather than reinventing the entire text stack.

Fontconfig handles discovery. Pango and HarfBuzz can retain the difficult responsibilities of script itemization, shaping, bidirectional layout, cluster order and font fallback. Lucent handles its own geometry, coverage generation and supported compositing.

An inventory test in the Omarchy VM discovered 693 font files and 705 distinct file-and-face combinations. Sampled glyphs produced visible Native output in 664 scalable faces, spanning TrueType, CFF and CFF2. Additional tests exercised variable weights, italic faces, ligatures, combining marks, Arabic, Hebrew, Indic scripts, Japanese and other languages.

The test also recorded unsupported cases and fallbacks; sampling installed fonts does not establish support for every glyph in every font. Complex color fonts, certain bitmap and SVG formats, some variation features and rendering contexts still require the existing host renderer. TrueType bytecode execution and full macOS behavior outside the measured font and size regimes remain unverified.

That is an intentional boundary. I want Lucent to accept arbitrary fonts and preserve the application's layout, not accumulate a collection of font-specific fixes. Unsupported operations should fall back explicitly rather than produce incorrect glyphs or corrupt the surrounding text.

## Performance is part of the design

Rendering quality alone isn't enough. If an alternate renderer makes an operating system feel sluggish, its aesthetic advantages become considerably less compelling.

The frozen Native renderer became a useful correctness oracle for performance work. Instead of accepting small visual changes in exchange for speed, optimized implementations had to reproduce its mask and pixel output.

Profiling exposed two expensive stages: contour normalization and scan conversion. Optimizations focused on reducing unnecessary intersection tests, indexing candidate edges, visiting only the scan rows intersected by each edge, reusing scratch storage, and accelerating supported compositing operations with AVX2.

The results were substantial compared with the original implementation:

| General text-run benchmark | Original Native | Optimized Native | FreeType, equivalent acceleration |
| --- | ---: | ---: | ---: |
| Cold-cache median | 392.702 µs | 95.963 µs | 23.074 µs |
| Warm-cache median | 16.512 µs | 3.797 µs | 3.717 µs |

<figure class="chart"><figcaption class="chart__caption">General text-run benchmark, median time per run (µs)</figcaption><div class="chart__group"><p class="chart__group-title">Cold cache</p><div class="chart__row chart__row--lucent-faint" style="--value: 1.0000"><span class="chart__label">Original Native</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">392.702</span></div><div class="chart__row chart__row--lucent" style="--value: 0.2444"><span class="chart__label">Optimized Native</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">95.963</span></div><div class="chart__row chart__row--baseline" style="--value: 0.0588"><span class="chart__label">FreeType</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">23.074</span></div></div><div class="chart__group"><p class="chart__group-title">Warm cache</p><div class="chart__row chart__row--lucent-faint" style="--value: 1.0000"><span class="chart__label">Original Native</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">16.512</span></div><div class="chart__row chart__row--lucent" style="--value: 0.2300"><span class="chart__label">Optimized Native</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">3.797</span></div><div class="chart__row chart__row--baseline" style="--value: 0.2251"><span class="chart__label">FreeType</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">3.717</span></div></div><p class="chart__note">Shorter is faster. Cold and warm use separate scales. FreeType ran with equivalent acceleration.</p></figure>

These paired development measurements used the same shaped workloads in the Ryzen VM, resident fonts and release builds. The optimized renderer was about four times faster than the original Native implementation on cold runs. Warm rendering reached near parity with the equivalently accelerated FreeType control.

The cold rasterizer still has significant ground to cover: it took roughly 4.16 times as long as that FreeType control. All 684 cold workload medians in the paired suite favored FreeType.

Caching opened a more immediate opportunity at the application level. A terminal repeatedly draws the same glyphs at the same size, foreground and background. By caching fully composited tiles for eligible opaque cells, Lucent reached a 1.653-microsecond warm line-paint median compared with 3.908 microseconds for the stock fcft/Pixman path in one terminal microbenchmark. That is a 2.36-times speedup for that specific workload, not a claim that the underlying rasterizer is already faster than FreeType.

Later live tests exercised the real Foot terminal rather than relying exclusively on microbenchmarks. In the system-integration package trial, median grid redraw time fell from 350.67 to 275.27 microseconds. Median color-change time fell from 345.19 to 302.06 microseconds. Startup, memory use and some tail latencies were worse, and scrolling results varied between trials.

<figure class="chart"><figcaption class="chart__caption">Live Foot terminal trial, median time (µs)</figcaption><div class="chart__group"><p class="chart__group-title">Grid redraw</p><div class="chart__row chart__row--baseline" style="--value: 1.0000"><span class="chart__label">Stock</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">350.67</span></div><div class="chart__row chart__row--lucent" style="--value: 0.7850"><span class="chart__label">Lucent</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">275.27</span></div></div><div class="chart__group"><p class="chart__group-title">Color change</p><div class="chart__row chart__row--baseline" style="--value: 0.9844"><span class="chart__label">Stock</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">345.19</span></div><div class="chart__row chart__row--lucent" style="--value: 0.8614"><span class="chart__label">Lucent</span><span class="chart__track" aria-hidden="true"><span class="chart__bar"></span></span><span class="chart__value">302.06</span></div></div><p class="chart__note">Medians only. Startup, memory use and some tail latencies were worse with Lucent, and scrolling varied between trials.</p></figure>

The performance picture is therefore mixed but encouraging. Lucent can already improve certain frequently repeated operations, while cold rasterization and worst-case latency remain active engineering problems.

Throughout the optimization and integration work, **all 83,212 regression draws and frames retained the frozen Native output**. Of those reference frames, 82,197 were exactly equal to their macOS counterparts.

## Making it part of Omarchy

Generating a beautiful specimen in a test application is one thing. Having the entire desktop render that way is a different engineering problem.

A Linux desktop contains multiple rendering paths. The foreground color and destination surface needed by Lucent may not be available at the point where a font library creates a glyph mask. Replacing a single shared library would not automatically reproduce the complete rendering policy.

The direction I settled on is a common renderer with integration points at the appropriate layers of the existing text stacks.

The initial system-integration build supports the actual Omarchy shell's Qt Quick path, GTK3's PangoCairo path, GTK4's GPU text atlas, and the Foot terminal. In disposable Wayland sessions, the normal Quickshell bar, application launcher, notifications, Folio file manager and both GTK toolkit generations submitted real glyphs to Lucent.

These integrations retain the applications' shaping, layout, clipping, selection and fallback behavior. Rather than filtering the finished desktop image, Lucent participates where glyph coverage is generated. GPU-backed toolkits continue to own their atlases and destination blending.

Activation is managed through the existing Omarchy session environment. A user-local, version-checked runtime supplies the compatible backends while the original distribution libraries remain installed. Normal application launches in the opted-in session can use Lucent without a separate command for each supported application.

The setup experience matters as much as the architecture. I built an animated Rust terminal installer that picks up the active Omarchy theme, reveals the Lucent wordmark through a procedural field of glyphs, and provides a single interface for activation, updates, restoration and removal.

The installer records the configuration changes it makes and maintains backups for recovery. It offers both a return to stock Omarchy rendering behavior and restoration of the user's previous configuration. The original system packages remain untouched by the current user-local deployment model.

Installation, interruption recovery, rollback and removal have been tested in isolated profiles. Full boot, logout, login and distribution-upgrade acceptance, along with physical-display and hardware-accelerated performance testing, still need to be completed before I consider the system integration ready for general distribution.

Most importantly, browser page rendering remains a major outstanding challenge. Chromium and Electron have their own Skia rendering paths, and Firefox uses WebRender. Qt Widgets is also incomplete. Successfully rendering toolkit menus or launching a browser window is not proof that Lucent is rendering the browser's document content.

The eventual experience should not expose that complexity to the user. The goal is one installation, one switch, and a reliable way back to the original desktop.

## Where Lucent goes next

Lucent began as an attempt to answer a question about text that I couldn't unsee. It has turned into a substantial exploration of typography, rendering algorithms, graphics integration and systems engineering.

The next major steps are to extend real desktop coverage, reduce cold-cache and GPU-integration overhead, improve uncommon glyph and color-format handling, and establish a maintainable packaging and upgrade strategy. For browsers, in particular, integration must preserve the application's security and sandboxing rather than trade those properties for typography.

I also want to be able to demonstrate Lucent convincingly to the Omarchy community. My hope is that it could eventually become an optional rendering mode for the desktop rather than another utility requiring users to fine-tune their applications individually.

I don't think better text on Linux should require changing everything else about the system. And I don't think the success of a project like this is defined solely by matching another renderer.

Ultimately, the interesting question is whether we can take what makes macOS typography so appealing and use that understanding to build something exceptionally good for Linux itself.

That's what I'm building with Lucent.
