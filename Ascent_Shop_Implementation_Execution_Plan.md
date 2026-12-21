# ASCENT SHOP --- Master Implementation & Execution Plan

**Document type:** Product, business and technical delivery roadmap\
**Version:** 1.0\
**Planning basis:** Existing Ascent Shop repository, selective reuse,
Iraq-first commerce, Middle East expansion\
**Target languages:** English, Arabic and Sorani Kurdish\
**Deployment direction:** Vercel storefront + separately hosted commerce
backend\
**Initial development infrastructure target:** USD 0--25/month where
practical

------------------------------------------------------------------------

## 1. Executive Summary

Ascent Shop will be developed as a headless, API-driven
clothing-commerce platform. Standard e-commerce capabilities will be
reused from an established open-source commerce engine rather than
rebuilt from scratch. The custom development effort will focus on
Ascent's differentiators:

-   Clothing customization and design studio.
-   Realistic 3D garment visualization.
-   Live AR virtual try-on.
-   AI-assisted design and styling, with configurable providers.
-   Iraq-first payment and delivery workflows that can expand
    internationally.
-   A professional administration and production-management experience.

The existing GitHub repository will be treated as the starting point.
Valuable components will be selectively migrated and refactored; the
project will not be blindly rewritten or coupled to legacy Firebase
implementation details.

**Preferred starting stack, subject to proof of concept:**

  -----------------------------------------------------------------------
  Layer                               Preferred technology
  ----------------------------------- -----------------------------------
  Storefront                          Next.js + TypeScript

  UI system                           Tailwind CSS + shadcn/ui

  Localization                        next-intl

  Commerce engine                     Medusa v2; compare with Vendure
                                      during proof of concept

  Database                            PostgreSQL, initially via Supabase

  Cache and background jobs           Redis

  Asset storage                       Supabase Storage initially, behind
                                      an S3-compatible abstraction

  3D                                  Existing Three.js implementation,
                                      refactored

  AR                                  MediaPipe Pose/segmentation +
                                      Three.js

  Frontend deployment                 Vercel

  Commerce backend                    Separate persistent Node.js hosting

  Source control and task tracking    GitHub + GitHub Projects
  -----------------------------------------------------------------------

**Budget reality:** USD 0--25/month is a reasonable early development
target, but may not cover dependable commercial production
infrastructure, backups, a persistent backend, Redis and Vercel Pro. Do
not compromise order security or database reliability to meet an
artificial hosting ceiling.

------------------------------------------------------------------------

## 2. Product Scope and Business Requirements

### 2.1 Business model

-   Ascent sells its own products only.
-   No third-party seller marketplace is required for the initial
    release.
-   Initial market is Iraq, with architecture ready for other Middle
    Eastern and international markets.
-   Cash on delivery (COD) is the initial payment method.
-   Local courier companies are the first delivery integrations.
-   International and local payment service providers (PSPs) must be
    integratable without rewriting checkout.
-   Both USD and IQD must be supported.
-   Exchange rates must be manually configurable by authorized
    administrators.

### 2.2 Languages and localization

Initial languages:

  Language         Locale              Direction
  ---------------- ------------------- -----------
  English          `en`                LTR
  Arabic           `ar`                RTL
  Sorani Kurdish   `ckb` or `ckb-IQ`   RTL

Localization requirements:

-   Every customer-facing page and component supports all three
    languages.
-   RTL and LTR layouts are designed into the component system.
-   Use CSS logical properties rather than hard-coded left/right
    positioning.
-   Localize product names, descriptions, categories, size information,
    checkout, notifications, validation messages and account pages.
-   Use suitable Arabic-script fonts and verify Sorani glyph coverage.
-   Language switching must preserve the cart and current customer
    journey.
-   Store translations separately from product identity and commerce
    identifiers.
-   Make it possible to add languages later without restructuring the
    database.
-   Use localized URL paths such as `/en/...`, `/ar/...` and `/ckb/...`.
-   Have native Sorani reviewers validate terminology and presentation.

### 2.3 Customization requirements

The design studio is a core product capability, not an optional
product-page widget.

Customers should be able to:

-   Select a supported garment, size, color and material.
-   Upload their own artwork.
-   Add text and personalized names.
-   Select front, back, left sleeve and right sleeve print zones where
    supported.
-   Move, resize, rotate and layer artwork.
-   Use approved design templates.
-   Import AI-generated artwork.
-   Preview the garment in realistic 3D.
-   Use live AR try-on on supported devices.
-   See a transparent customization and order-price breakdown.
-   Save a design and return to edit it.
-   Place an order while preserving the exact design configuration.

### 2.4 Currency and pricing

-   Support USD and IQD.
-   Provide manual exchange-rate management.
-   Store the exchange rate used at checkout with the order.
-   Never recalculate historical orders when the exchange rate changes.
-   Use integer minor units or an appropriate decimal money
    representation; never rely on JavaScript floating-point arithmetic
    for money.
-   Configure rounding rules and currency precision explicitly.
-   Keep base prices and customization prices configurable through the
    admin.

Initial example pricing:

  Item              Initial charge
  --------------- ----------------
  Base T-shirt                \$10
  Small design                 \$2
  Medium design                \$4
  Large design                 \$6
  Small name                   \$2
  Medium name                  \$4
  Large name                   \$8

These are initial business rules, not hard-coded constants. The system
must support additional sizes, garment-specific pricing, multiple print
zones, quantity pricing, discounts and production charges.

------------------------------------------------------------------------

## 3. Architecture Principles

1.  **Reuse proven commerce capabilities.** Do not rebuild products,
    variants, carts, customer accounts, orders and standard inventory if
    the commerce engine already provides them.
2.  **Keep Ascent-specific capabilities modular.** Design studio,
    garment engine, AR and AI should be separate packages/services with
    clear interfaces.
3.  **Keep commerce data authoritative.** The commerce engine owns
    customers, products, variants, carts, orders and inventory.
4.  **Keep prices authoritative on the server.** The frontend may
    display estimates, but the backend recalculates and validates final
    prices.
5.  **Avoid competing identity systems.** Do not make Medusa customer
    authentication and Supabase Auth compete to own the same customer
    identities.
6.  **Make integrations replaceable.** Payment, courier, AI and storage
    providers must be connected through adapters.
7.  **Build mobile-first.** Test low-end Android devices and iPhone
    Safari throughout development.
8.  **Design for graceful degradation.** Normal shopping and checkout
    must continue if AI, AR or a third-party integration is unavailable.
9.  **Preserve production truth.** The artwork attached to an order must
    be reproducible and immutable, even if the customer's saved design
    is later edited.
10. **Incremental migration.** Preserve the current production branch
    and migrate one feature at a time.

### 3.1 Logical architecture

``` text
Customer browser / mobile device
              |
              v
Next.js storefront (Vercel)
              |
              v
Commerce API / Ascent API
              |
       +------+-----------------------+
       |                              |
       v                              v
Commerce engine                 Ascent modules
(products, carts,               (design studio,
customers, orders,               pricing, garment
inventory)                       metadata, AI)
       |                              |
       +---------------+--------------+
                       |
                       v
                  PostgreSQL
                       |
             +---------+---------+
             |                   |
             v                   v
         Redis             Object storage
      (queues/cache)      (uploads, models,
                           previews, artwork)

External adapters:
- Payment providers
- Courier providers
- AI providers
- Email/notification providers
```

### 3.2 Monorepo proposal

``` text
ascent-shop/
├── apps/
│   ├── storefront/          # Next.js customer website
│   ├── commerce/             # Medusa backend
│   └── admin-extension/      # Ascent admin customizations
├── packages/
│   ├── design-studio/        # Garment editor
│   ├── garment-engine/       # Three.js and garment models
│   ├── ar-engine/            # Pose tracking and occlusion
│   ├── pricing/              # Pricing contracts and shared types
│   ├── localization/         # English, Arabic, Sorani
│   ├── integrations/         # Payment, courier, AI adapters
│   └── ui/                   # Shared design system
├── infrastructure/
│   ├── database/
│   ├── deployment/
│   └── documentation/
└── docs/
    ├── architecture/
    ├── decisions/
    ├── operations/
    └── testing/
```

This is a target structure, not a requirement to move every file
immediately. The final package boundaries should be based on dependency
inspection and the proof of concept.

------------------------------------------------------------------------

# 4. Phased Implementation and Execution Plan

Planning estimate: approximately **20--30 weeks** for a well-tested
first commercial release with a small, capable team. This is a planning
estimate, not a guaranteed deadline. 3D/AR engineering, production
assets and payment-provider onboarding are major schedule uncertainties.

## Phase 0 --- Project Governance and Repository Preparation

**Estimated duration:** 1 week\
**Objective:** Establish a safe development process and understand what
already exists.

  ID      Task                                                    Priority
  ------- ------------------------------------------------------- ----------
  P0-01   Review current GitHub repository and latest code        Critical
  P0-02   Identify reusable components and technical debt         Critical
  P0-03   Identify existing Firebase dependencies                 Critical
  P0-04   Inventory 3D, AR and design-studio functionality        Critical
  P0-05   Identify abandoned, duplicated and unused components    High
  P0-06   Create a separate development branch                    Critical
  P0-07   Establish main, development and feature branch rules    High
  P0-08   Create issue tracking and task labels                   High
  P0-09   Establish coding conventions and review requirements    High
  P0-10   Document current application behavior and screenshots   High

**Deliverables**

-   Existing-code audit.
-   Reuse/replace/rebuild matrix.
-   Branching strategy.
-   Initial issue backlog.
-   Technical risk register.

**Acceptance criteria**

-   Existing `main` branch remains untouched.
-   All important existing features have an identified migration
    decision.
-   Developers can work without interfering with the current version.

## Phase 1 --- Technical Architecture and Proof of Concept

**Estimated duration:** 1--2 weeks\
**Objective:** Validate the architecture before investing in the full
implementation.

  -----------------------------------------------------------------------
  ID                      Task                    Priority
  ----------------------- ----------------------- -----------------------
  P1-01                   Finalize Medusa v2      Critical
                          versus Vendure decision 

  P1-02                   Validate Next.js        Critical
                          architecture            

  P1-03                   Validate                Critical
                          PostgreSQL/Supabase     
                          compatibility           

  P1-04                   Define Redis and        High
                          background-worker       
                          requirements            

  P1-05                   Define Ascent           Critical
                          customization module    
                          boundaries              

  P1-06                   Define API              Critical
                          communication           
                          architecture            

  P1-07                   Define customer         Critical
                          authentication          
                          ownership               

  P1-08                   Define payment-provider High
                          interface               

  P1-09                   Define courier-provider High
                          interface               

  P1-10                   Define localization     Critical
                          architecture            

  P1-11                   Test a customized       Critical
                          T-shirt order through   
                          the proposed            
                          architecture            

  P1-12                   Approve architecture    Critical
                          and document trade-offs 
  -----------------------------------------------------------------------

**Proof-of-concept scenario**

A test customer must be able to:

1.  Select a T-shirt.
2.  Choose size and color.
3.  Add a custom design.
4.  Get a calculated price.
5.  Add the product to a cart.
6.  Place a test COD order.
7.  See the order in commerce administration.

**Acceptance criteria**

-   The commerce engine manages the product and order.
-   Customization data survives checkout.
-   The server calculates and validates the order price.
-   The design configuration can be retrieved from the order.
-   No production payment is required for the proof of concept.

**Gate:** Do not proceed to the complete storefront until the
customization-to-order architecture works.

## Phase 2 --- Infrastructure and Development Environment

**Estimated duration:** 1--2 weeks\
**Objective:** Build a repeatable environment for local development,
testing and deployment.

  ID      Task                                            Priority
  ------- ----------------------------------------------- ----------
  P2-01   Set up monorepo structure                       Critical
  P2-02   Configure TypeScript and shared configuration   High
  P2-03   Set up Next.js storefront                       Critical
  P2-04   Set up Medusa backend                           Critical
  P2-05   Configure PostgreSQL                            Critical
  P2-06   Configure Redis                                 High
  P2-07   Configure object storage                        High
  P2-08   Configure environment variables and secrets     Critical
  P2-09   Configure local development environment         Critical
  P2-10   Configure GitHub Actions CI                     High
  P2-11   Configure automated linting and type checking   High
  P2-12   Configure preview deployment on Vercel          High
  P2-13   Configure backend staging deployment            High
  P2-14   Configure logging and error reporting           High
  P2-15   Configure database migration strategy           Critical

**Deliverables**

-   Running local environment.
-   Development and staging environments.
-   CI pipeline.
-   Database connection.
-   Deployment documentation.

**Acceptance criteria**

-   A developer can clone the repository and start the application using
    documented instructions.
-   Frontend and backend communicate securely.
-   Preview deployments do not affect production data.
-   Secrets are not committed to GitHub.

## Phase 3 --- Commerce Engine and Database

**Estimated duration:** 2--3 weeks\
**Objective:** Establish the trusted commerce system.

  ID      Task                                             Priority
  ------- ------------------------------------------------ ----------
  P3-01   Install and configure selected commerce engine   Critical
  P3-02   Configure PostgreSQL schema and migrations       Critical
  P3-03   Configure product catalog module                 Critical
  P3-04   Configure product variants                       Critical
  P3-05   Configure customer accounts                      Critical
  P3-06   Configure customer addresses                     High
  P3-07   Configure carts and cart persistence             Critical
  P3-08   Configure orders and order items                 Critical
  P3-09   Configure inventory management                   High
  P3-10   Configure product categories and collections     High
  P3-11   Configure regional pricing and currencies        Critical
  P3-12   Define customization data persistence            Critical
  P3-13   Define order design snapshots                    Critical
  P3-14   Configure database indexes and constraints       High
  P3-15   Configure backup and restore procedures          Critical

**Data ownership**

  Data                        Primary owner
  --------------------------- ----------------------------------------
  Products and variants       Commerce engine
  Customers                   Commerce engine
  Carts and orders            Commerce engine
  Inventory                   Commerce engine
  Customization projects      Ascent module
  Garment model metadata      Ascent module
  Payment transactions        Payment module
  Courier and shipment data   Fulfillment module
  Exchange rates              Ascent pricing module
  Uploaded artwork            Object storage, referenced by database

**Acceptance criteria**

-   Product, customer, cart and order operations work through supported
    APIs.
-   Database migrations are repeatable.
-   Orders retain original pricing and product information.
-   Customization records remain associated with the correct order
    items.
-   Backup restoration is tested.

## Phase 4 --- Multilingual Storefront and UI/UX

**Estimated duration:** 3--4 weeks\
**Objective:** Build the responsive customer-facing experience.

  ID      Task                                            Priority
  ------- ----------------------------------------------- ----------
  P4-01   Create Ascent design system                     Critical
  P4-02   Define typography, colors and spacing           High
  P4-03   Build responsive header and navigation          Critical
  P4-04   Build mobile navigation                         Critical
  P4-05   Build homepage                                  Critical
  P4-06   Build product listing pages                     Critical
  P4-07   Build product detail pages                      Critical
  P4-08   Build category and collection pages             High
  P4-09   Build search and filtering                      High
  P4-10   Build customer login and registration           Critical
  P4-11   Build customer profile                          High
  P4-12   Build cart page and mini-cart                   Critical
  P4-13   Build checkout interface                        Critical
  P4-14   Integrate English translations                  Critical
  P4-15   Integrate Arabic translations and RTL           Critical
  P4-16   Integrate Sorani Kurdish translations and RTL   Critical
  P4-17   Implement language switching                    High
  P4-18   Implement responsive typography and fonts       High
  P4-19   Optimize mobile images and loading              High
  P4-20   Add accessibility and keyboard navigation       High
  P4-21   Add SEO metadata and localized URLs             High

**Acceptance criteria**

-   All main pages work in all three languages.
-   Arabic and Sorani pages use proper RTL layout.
-   Layout works at phone, tablet and desktop widths.
-   Switching languages does not erase the cart.
-   Checkout is usable on mobile without horizontal scrolling.
-   Product information has appropriate localized metadata.

**Localization warning:** Do not merely translate English labels.
Product descriptions, size information, customer notifications and error
messages must also be localized.

## Phase 5 --- Product Catalog and Administration

**Estimated duration:** 2 weeks\
**Objective:** Allow the business to manage its catalog without
developer assistance.

  -----------------------------------------------------------------------
  ID                      Task                    Priority
  ----------------------- ----------------------- -----------------------
  P5-01                   Configure product       Critical
                          creation                

  P5-02                   Configure garment       Critical
                          categories              

  P5-03                   Configure sizes and     Critical
                          color variants          

  P5-04                   Configure fabrics and   High
                          material specifications 

  P5-05                   Configure product image Critical
                          gallery                 

  P5-06                   Configure localized     Critical
                          product names and       
                          descriptions            

  P5-07                   Configure product base  Critical
                          prices                  

  P5-08                   Configure stock and     High
                          availability            

  P5-09                   Configure product       High
                          visibility and          
                          publishing              

  P5-10                   Configure product       High
                          collections             

  P5-11                   Configure design        Critical
                          eligibility per product 

  P5-12                   Configure print zones   Critical
                          per garment             

  P5-13                   Add custom Ascent admin High
                          sections                

  P5-14                   Add product             Medium
                          import/export           
  -----------------------------------------------------------------------

**Initial product catalog**

-   T-shirts.
-   Hoodies.
-   Polos.
-   Long-sleeve shirts.
-   Jeans.
-   Cargo pants.
-   Joggers.
-   Jackets.
-   Coats.
-   Caps and accessories.
-   Mugs, glassware, bags and other merchandise where applicable.

**Acceptance criteria:** An administrator can add a garment, upload
images, define variants, set prices, assign supported print locations
and publish it without modifying code.

## Phase 6 --- Pricing, Cart and Checkout

**Estimated duration:** 2--3 weeks\
**Objective:** Make pricing and order creation trustworthy.

  ID      Task                                           Priority
  ------- ---------------------------------------------- ----------
  P6-01   Create central pricing service                 Critical
  P6-02   Configure garment base prices                  Critical
  P6-03   Configure design-size charges                  Critical
  P6-04   Configure name-size charges                    Critical
  P6-05   Support multiple print locations               High
  P6-06   Support quantity and bulk orders               High
  P6-07   Configure discounts and promotions             Medium
  P6-08   Configure manual USD/IQD exchange rate         Critical
  P6-09   Add exchange-rate audit history                High
  P6-10   Save exchange rate at checkout                 Critical
  P6-11   Configure delivery fee calculation             Critical
  P6-12   Calculate taxes and other applicable charges   High
  P6-13   Validate prices on backend                     Critical
  P6-14   Prevent cart tampering                         Critical
  P6-15   Implement COD checkout                         Critical
  P6-16   Configure order confirmation                   High
  P6-17   Configure order status tracking                High
  P6-18   Test quantity and price edge cases             Critical

**Pricing acceptance criteria**

-   Frontend and backend return consistent pricing.
-   Backend rejects manipulated totals.
-   Checkout stores the exchange rate used.
-   Historical orders never change when the exchange rate changes.
-   Customers can place COD orders.
-   Quantity options support the intended 100, 200, 300, 400 and 500
    quantities where production rules allow them.

## Phase 7 --- Ascent Clothing Design Studio

**Estimated duration:** 4--6 weeks\
**Objective:** Create a complete clothing customization experience.

  ID      Task                                               Priority
  ------- -------------------------------------------------- ----------
  P7-01   Extract existing editor from current application   Critical
  P7-02   Create standalone design-studio package            Critical
  P7-03   Define garment template format                     Critical
  P7-04   Define print-zone coordinates                      Critical
  P7-05   Implement front print zone                         Critical
  P7-06   Implement back print zone                          Critical
  P7-07   Implement left and right sleeve zones              High
  P7-08   Implement image upload                             Critical
  P7-09   Implement text layers                              Critical
  P7-10   Implement name personalization                     Critical
  P7-11   Implement image resizing and positioning           Critical
  P7-12   Implement rotation and alignment                   High
  P7-13   Implement layer ordering                           High
  P7-14   Implement undo and redo                            High
  P7-15   Implement design duplication and deletion          High
  P7-16   Implement saved design projects                    Critical
  P7-17   Implement design autosave                          High
  P7-18   Implement AI-generated design import               High
  P7-19   Implement print-resolution validation              Critical
  P7-20   Implement production-file generation               Critical
  P7-21   Implement design preview snapshots                 Critical
  P7-22   Connect studio to commerce cart                    Critical
  P7-23   Connect customization pricing                      Critical
  P7-24   Implement mobile editor controls                   Critical
  P7-25   Implement localized editor interface               High
  P7-26   Test different garment templates                   Critical

### Required design-studio data

Each customized item must retain:

-   Product and variant identifiers.
-   Garment template and model version.
-   Selected color and size.
-   Artwork files and asset references.
-   Layer data and transformations.
-   Print locations and print dimensions.
-   Personalized text and names.
-   Pricing breakdown.
-   Preview image.
-   Production output file.
-   Design version and timestamp.

**Acceptance criteria**

A customer can create a design, save it, leave the page, return to it,
modify it, add it to the cart and place an order. Production staff can
recover the original design without recreating it manually.

**Critical rule:** The design file attached to an order must not change
if the customer subsequently edits their saved project.

## Phase 8 --- Realistic 3D Garment Engine

**Estimated duration:** 3--5 weeks\
**Objective:** Make clothing visualization a major selling feature.

  ID      Task                                             Priority
  ------- ------------------------------------------------ ----------
  P8-01   Audit existing Three.js garment engine           Critical
  P8-02   Audit garment geometry and UV maps               Critical
  P8-03   Standardize GLB/GLTF garment format              Critical
  P8-04   Create garment model library                     Critical
  P8-05   Implement PBR fabric materials                   Critical
  P8-06   Implement fabric texture mapping                 Critical
  P8-07   Implement realistic garment folds and wrinkles   High
  P8-08   Implement lighting and shadows                   High
  P8-09   Implement front/back camera controls             Critical
  P8-10   Implement garment color switching                Critical
  P8-11   Apply design layers to garment print surfaces    Critical
  P8-12   Implement sleeve print mapping                   High
  P8-13   Optimize geometry and textures                   Critical
  P8-14   Implement loading and fallback states            High
  P8-15   Implement mobile rendering profile               Critical
  P8-16   Implement model caching                          High
  P8-17   Test on low-end Android devices                  Critical
  P8-18   Test on iPhone Safari                            Critical
  P8-19   Verify preview matches print configuration       Critical

**Acceptance criteria**

-   Customers can rotate garments and inspect front, back and supported
    sides.
-   Designs appear in their correct print zones.
-   Fabric appearance is believable under different lighting.
-   Switching garment colors does not break the design.
-   Viewer remains usable on common mobile devices.
-   Viewer handles loading failures gracefully.

## Phase 9 --- Live AR Virtual Try-On

**Estimated duration:** 4--6 weeks\
**Objective:** Build a functioning virtual try-on experience, not a
camera overlay.

  ID      Task                                             Priority
  ------- ------------------------------------------------ ----------
  P9-01   Audit existing AR pose-tracking implementation   Critical
  P9-02   Audit camera permission and lifecycle            Critical
  P9-03   Configure MediaPipe Pose Landmarker              Critical
  P9-04   Configure segmentation model                     Critical
  P9-05   Build landmark smoothing                         Critical
  P9-06   Build shoulder and torso alignment               Critical
  P9-07   Build garment scale calculations                 Critical
  P9-08   Build 3D garment tracking                        Critical
  P9-09   Build garment deformation/fit behavior           Critical
  P9-10   Implement foreground occlusion                   Critical
  P9-11   Implement camera mirroring and crop handling     Critical
  P9-12   Implement body movement tracking                 Critical
  P9-13   Implement stability and jitter correction        High
  P9-14   Implement lighting and color adaptation          Medium
  P9-15   Implement AR loading and camera guidance         High
  P9-16   Implement unsupported-device fallback            Critical
  P9-17   Optimize mobile GPU and CPU performance          Critical
  P9-18   Test standing, turning and arm movement          Critical
  P9-19   Test multiple body shapes and heights            High
  P9-20   Validate camera privacy and permissions          Critical

**Acceptance criteria**

-   Garment appears on the customer's body rather than floating in front
    of the camera.
-   Garment follows torso and shoulder movement.
-   Arms can appear in front of the garment through occlusion.
-   Experience remains stable when the customer moves.
-   Clear instructions appear if tracking quality is insufficient.
-   Unsupported devices receive a graceful alternative.

**Realism limitation:** A single front-facing camera cannot guarantee
accurate clothing fit or true fabric simulation from every angle. The
experience should be described as a visual try-on, not a guarantee of
exact garment sizing or physical fit. More accurate fit estimation
requires calibration, measurements and more advanced modeling.

## Phase 10 --- Payments, Delivery and AI Integrations

**Estimated duration:** 2--4 weeks, excluding potentially longer
provider onboarding.

### A. Payments

  -----------------------------------------------------------------------
  ID                      Task                    Priority
  ----------------------- ----------------------- -----------------------
  P10-01                  Create payment-provider Critical
                          adapter interface       

  P10-02                  Implement COD provider  Critical

  P10-03                  Define payment status   Critical
                          lifecycle               

  P10-04                  Implement secure        Critical
                          webhook verification    

  P10-05                  Implement idempotency   Critical
                          and duplicate           
                          protection              

  P10-06                  Integrate first Iraqi   High
                          PSP when merchant       
                          access is approved      

  P10-07                  Test payment success    Critical
                          and failure             

  P10-08                  Implement refunds and   High
                          reconciliation          

  P10-09                  Prepare international   High
                          PSP integration         

  P10-10                  Document provider       High
                          onboarding requirements 
  -----------------------------------------------------------------------

Providers to evaluate include ZainCash, FastPay, Qi Card and other
licensed providers that can onboard the actual business entity.
International PSP availability depends on the business's legal country,
banking and merchant eligibility. Provider selection must be confirmed
before implementation.

### B. Delivery

  ID       Task                                          Priority
  -------- --------------------------------------------- ----------
  P10-11   Create courier adapter interface              Critical
  P10-12   Configure local delivery zones                Critical
  P10-13   Configure delivery fees                       Critical
  P10-14   Implement manual courier assignment           Critical
  P10-15   Implement shipment tracking references        High
  P10-16   Implement delivery status updates             High
  P10-17   Implement COD collection reconciliation       Critical
  P10-18   Add courier API integration where available   Medium

### C. AI

  ID       Task                                             Priority
  -------- ------------------------------------------------ ----------
  P10-19   Create AI-provider abstraction                   High
  P10-20   Configure Gemini integration                     High
  P10-21   Implement AI design generation                   High
  P10-22   Implement AI stylist                             Medium
  P10-23   Implement product description generation         Medium
  P10-24   Implement image analysis and design validation   High
  P10-25   Configure usage limits and budgets               High
  P10-26   Implement provider failure handling              High
  P10-27   Implement admin AI configuration                 High

**Acceptance criteria**

-   Payment and delivery providers can be changed without rewriting
    checkout.
-   AI features can be enabled or disabled independently.
-   Provider credentials are protected.
-   Payment confirmation comes from verified provider status, not a
    browser redirect.
-   COD collection is tracked independently of payment confirmation.
-   Storefront shopping and checkout continue if an AI provider is
    unavailable.

## Phase 11 --- Production and Fulfillment Operations

**Estimated duration:** 2 weeks\
**Objective:** Ensure customized orders can be manufactured and
delivered consistently.

  ID       Task                                              Priority
  -------- ------------------------------------------------- ----------
  P11-01   Define production order workflow                  Critical
  P11-02   Create production dashboard                       Critical
  P11-03   Display order design and print files              Critical
  P11-04   Implement production approval                     High
  P11-05   Implement production status tracking              Critical
  P11-06   Implement rejected-artwork handling               High
  P11-07   Implement production notes                        High
  P11-08   Implement packaging status                        Medium
  P11-09   Implement dispatch and delivery handover          Critical
  P11-10   Implement returned and failed delivery handling   High
  P11-11   Implement cancellation workflow                   High
  P11-12   Implement customer notifications                  High
  P11-13   Implement order history and tracking page         High

**Suggested order lifecycle**

1.  Pending confirmation.
2.  Confirmed.
3.  Design approved.
4.  In production.
5.  Quality control.
6.  Packed.
7.  Dispatched.
8.  Delivered.

Additional outcomes: canceled, failed delivery, returned, refunded and
rejected.

**Acceptance criteria**

Production staff can identify what needs to be printed, access the exact
production artwork, update order status and hand the finished product to
a courier.

## Phase 12 --- Security, Performance and Quality Assurance

**Estimated duration:** 2--3 weeks\
**Objective:** Verify the system before accepting real customers and
payments.

  ID       Task                                            Priority
  -------- ----------------------------------------------- ----------
  P12-01   Security review of authentication               Critical
  P12-02   Review admin roles and permissions              Critical
  P12-03   Review database access policies                 Critical
  P12-04   Review server-side price validation             Critical
  P12-05   Review payment security                         Critical
  P12-06   Review file upload restrictions                 Critical
  P12-07   Review API authentication and rate limits       Critical
  P12-08   Test cross-site scripting and injection risks   Critical
  P12-09   Test CSRF and session security                  High
  P12-10   Test unauthorized order access                  Critical
  P12-11   Test customer data privacy                      Critical
  P12-12   Test mobile responsiveness                      Critical
  P12-13   Test RTL layouts                                Critical
  P12-14   Test 3D and AR on target devices                Critical
  P12-15   Test concurrent orders                          High
  P12-16   Test database backup restoration                Critical
  P12-17   Test payment duplicate callbacks                Critical
  P12-18   Test courier failure scenarios                  High
  P12-19   Test AI provider failure scenarios              High
  P12-20   Run performance and load tests                  Critical
  P12-21   Run end-to-end checkout tests                   Critical
  P12-22   Prepare incident and rollback procedures        High

**Required test categories**

-   Unit tests: pricing, exchange rate, design calculations.
-   Integration tests: commerce APIs, database, payments and delivery.
-   End-to-end tests: full customer purchase journey.
-   Visual tests: mobile, tablet, desktop and RTL.
-   Device tests: iOS Safari and Android Chrome.
-   Security tests: authentication, authorization and file uploads.
-   Recovery tests: database restore and deployment rollback.

**Acceptance criteria**

No critical or high-severity security defects remain unresolved.
Checkout, pricing, order creation and production-file retrieval pass
end-to-end tests.

## Phase 13 --- Production Launch and Continuous Improvement

**Estimated duration:** 1--2 weeks initially; ongoing afterward.

  ID       Task                                          Priority
  -------- --------------------------------------------- ----------
  P13-01   Prepare production infrastructure             Critical
  P13-02   Configure production domain and DNS           Critical
  P13-03   Configure production secrets                  Critical
  P13-04   Configure backups and monitoring              Critical
  P13-05   Configure analytics and conversion tracking   High
  P13-06   Configure SEO and sitemap                     High
  P13-07   Load final product catalog                    Critical
  P13-08   Upload and validate garment models            Critical
  P13-09   Validate all translations                     Critical
  P13-10   Configure live delivery zones                 Critical
  P13-11   Enable COD                                    Critical
  P13-12   Enable PSP after merchant approval            High
  P13-13   Run internal test orders                      Critical
  P13-14   Run limited customer pilot                    Critical
  P13-15   Fix launch issues                             Critical
  P13-16   Open public registration and sales            Critical
  P13-17   Monitor errors and checkout conversion        High
  P13-18   Establish weekly improvement cycle            High

**Acceptance criteria**

-   A real customer can place an order.
-   The business can process, produce and deliver it.
-   The customer receives understandable order updates.
-   Administrators can track transactions and order statuses.
-   Monitoring and recovery processes are operational.

------------------------------------------------------------------------

# 5. Cross-Project Requirements

These requirements apply throughout all phases.

  -----------------------------------------------------------------------
  Workstream                          Requirements
  ----------------------------------- -----------------------------------
  Security                            Access control, secure APIs,
                                      secrets, encryption, audit logs

  Localization                        English, Arabic, Sorani, RTL,
                                      translated content

  Accessibility                       Keyboard access, contrast, readable
                                      typography

  Performance                         Mobile optimization, caching, image
                                      optimization

  SEO                                 Localized URLs, metadata,
                                      structured product data

  Reliability                         Backups, recovery, monitoring,
                                      alerts

  Maintainability                     Modular architecture,
                                      documentation, code review

  Business operations                 Production, inventory, delivery and
                                      reconciliation

  Financial accuracy                  Currency precision, exchange-rate
                                      history, order snapshots

  Privacy                             Consent, data retention, upload
                                      controls and deletion procedures
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 6. Milestones and Approval Gates

A phase is not complete merely because its code has been written. It is
complete only when its deliverables and acceptance criteria have been
verified.

  -----------------------------------------------------------------------
  Milestone               Required result         Approval
  ----------------------- ----------------------- -----------------------
  M0                      Repository and          Project owner
                          migration strategy      
                          approved                

  M1                      One customized T-shirt  Technical + business
                          can complete a test     
                          order                   

  M2                      Infrastructure and      Technical
                          commerce backend        
                          operational             

  M3                      Three-language          Product owner
                          storefront functional   

  M4                      Product catalog and COD Business
                          checkout operational    

  M5                      Design studio creates   Production + technical
                          production-ready        
                          artwork                 

  M6                      Realistic 3D viewer     Product owner
                          passes mobile tests     

  M7                      Live AR passes          Product owner
                          real-device acceptance  
                          tests                   

  M8                      Payment and courier     Business + technical
                          adapters validated      

  M9                      Security and end-to-end Technical
                          testing approved        

  M10                     Pilot orders            Business
                          successfully delivered  

  M11                     Public launch approved  Project owner
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 7. Task Tracking System

Use GitHub Projects as the permanent project-management source of truth
because the source code already lives in GitHub.

**Project name:** `ASCENT SHOP — Product Development`

### 7.1 Board columns

1.  Backlog --- approved tasks waiting to start.
2.  Ready --- requirements and dependencies are clear.
3.  In Progress --- actively being developed.
4.  Code Review --- implementation is under review.
5.  Testing --- QA and acceptance testing.
6.  Blocked --- waiting on a dependency or decision.
7.  Done --- verified and accepted.

### 7.2 Required task fields

  Field                 Example
  --------------------- -------------------------------------------
  Task ID               P7-08
  Title                 Implement image upload
  Phase                 Phase 7
  Priority              Critical
  Status                Ready
  Owner                 Developer / designer / QA
  Dependencies          P7-01, P7-02
  Estimated effort      2 days
  Acceptance criteria   Upload, validate, save and retrieve image
  Pull request          Linked GitHub PR
  Test status           Not tested / Passed / Failed
  Notes                 Known limitations and decisions

### 7.3 Priority definitions

-   **Critical:** Blocks the business or another important feature.
-   **High:** Required for the first production release.
-   **Medium:** Valuable, but can be released later.
-   **Low:** Enhancement or optional improvement.

### 7.4 Definition of Done

A task cannot move to Done until:

-   Code is implemented.
-   Code review is completed.
-   Type checks and linting pass.
-   Relevant automated tests pass.
-   Responsive behavior is verified where applicable.
-   Security requirements are met.
-   Documentation is updated.
-   Feature is deployed to staging.
-   Acceptance criteria are verified.

------------------------------------------------------------------------

# 8. Dependencies and Execution Order

Some activities can run in parallel. Others must wait for their
foundations.

``` mermaid
flowchart TD
    A["Phase 0: Repository and governance"] --> B["Phase 1: Architecture proof of concept"]
    B --> C["Phase 2: Infrastructure"]
    C --> D["Phase 3: Commerce and database"]
    D --> E["Phase 4: Multilingual storefront"]
    D --> F["Phase 5: Catalog and admin"]
    F --> G["Phase 6: Pricing and checkout"]
    G --> H["Phase 7: Design studio"]
    H --> I["Phase 8: 3D garment engine"]
    I --> J["Phase 9: Live AR"]
    G --> K["Phase 10: Payment and delivery"]
    D --> L["Phase 10: AI integrations"]
    H --> M["Phase 11: Production workflow"]
    K --> M
    J --> N["Phase 12: Full QA and security"]
    M --> N
    E --> N
    L --> N
    N --> O["Phase 13: Launch"]
```

The storefront UI and product catalog can be developed in parallel after
the architecture is stable. The 3D and AR teams can also work alongside
commerce development, but their final integration depends on the
design-studio data model.

------------------------------------------------------------------------

# 9. Budget and Resource Planning

### 9.1 Development infrastructure

  Expense       Development approach
  ------------- -----------------------------------------
  Source code   GitHub
  Frontend      Vercel preview deployments
  Database      Supabase development tier
  Backend       Local or low-cost staging host
  Redis         Development service
  Storage       Limited development storage
  AI            Limited testing or disabled by default
  3D assets     Existing models and open-source tooling
  Payment       Sandbox/test environments
  Domain        Purchase when preparing launch

A \$0--25 monthly budget is appropriate for early development
experiments, not necessarily reliable production. Production requires a
dependable database, backups, persistent backend, Redis where required,
monitoring and appropriate commercial hosting.

### 9.2 Team responsibilities

  Role                       Main responsibility
  -------------------------- ------------------------------------------
  Product/business owner     Requirements, prices, business decisions
  Senior software engineer   Architecture and code quality
  Frontend engineer          Storefront and responsive UI
  3D/AR engineer             Garment engine and virtual try-on
  Backend engineer           Commerce, integrations and database
  QA engineer                Testing and release verification
  Designer                   UI/UX and visual assets

These are responsibilities, not necessarily seven separate hires. A
small team may combine roles, but 3D/AR and commerce/backend engineering
require different specialist skills.

------------------------------------------------------------------------

# 10. First 10 Execution Tasks

Do not start with a complete visual redesign or AR improvements before
completing these foundational tasks.

  ------------------------------------------------------------------------
                         Order Task                  Expected result
  ---------------------------- --------------------- ---------------------
                             1 Create a safe         Current code
                               development branch    protected

                             2 Inventory reusable    Migration decisions
                               code                  

                             3 Confirm Medusa v2     Commerce architecture
                               proof of concept      validated

                             4 Create monorepo       New application
                                                     structure

                             5 Connect PostgreSQL    Database working

                             6 Configure backend and Commerce API running
                               Redis                 

                             7 Create one T-shirt    First real commerce
                               product               product

                             8 Implement             Customization data
                               design-project data   persisted
                               model                 

                             9 Create test           One complete test
                               design-to-order       purchase
                               workflow              

                            10 Approve architecture  Foundation ready for
                               milestone             expansion
  ------------------------------------------------------------------------

**First engineering milestone:** One T-shirt → select size and color →
upload a design → position it on the front → preview in 3D → calculate
price → place a COD test order → view the order and production artwork
in admin.

This vertical slice will expose architectural mistakes early, before
weeks are spent building the full UI.

------------------------------------------------------------------------

# 11. Project Management Rules

1.  Never make large unreviewed changes directly to `main`.
2.  Every feature gets a GitHub issue and defined acceptance criteria.
3.  Every completed feature gets a pull request and testing evidence.
4.  No payment or order total is trusted merely because the frontend
    calculated it.
5.  No design is production-ready until its print output has been
    verified.
6.  No AR feature is complete until it works on actual phones.
7.  Every external integration must have a fallback or manual operating
    mode.
8.  No phase is marked Done based solely on a developer saying the code
    is finished.
9.  Every major architecture decision is documented.
10. Release working increments rather than waiting until the entire
    platform is finished.

**Business continuity principle:** Ascent must remain capable of taking
and fulfilling normal clothing orders even when the AI service, AR
feature or a third-party integration is unavailable.

------------------------------------------------------------------------

# 12. Risks and Mitigation

  -----------------------------------------------------------------------
  Risk                    Impact                  Mitigation
  ----------------------- ----------------------- -----------------------
  Commerce engine does    High                    Validate with a T-shirt
  not support required                            proof of concept before
  customization workflow                          committing
  cleanly                                         

  Existing code is        High                    Migrate incrementally
  tightly coupled to                              and define clear data
  Firebase                                        ownership

  3D models lack suitable High                    Audit assets early and
  UV maps or print zones                          establish a
                                                  garment-template
                                                  specification

  AR quality is           High                    Test on real devices
  inconsistent across                             and define
  phones                                          supported-device
                                                  fallback

  PSP cannot onboard the  High                    Keep COD functional and
  business entity                                 use provider adapters

  Courier has no API      Medium                  Support manual
                                                  assignment and tracking

  Hosting costs exceed    Medium                  Separate development
  initial budget                                  and production budgets;
                                                  scale after validation

  AI usage becomes        Medium                  Provider configuration,
  expensive                                       usage limits and
                                                  budgets

  RTL/Sorani quality is   High                    Native review and
  poor                                            automated RTL visual
                                                  tests

  Design preview differs  Critical                Generate production
  from printed output                             artwork from the same
                                                  saved design data and
                                                  validate it
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 13. Progress Reporting

Use a weekly project review with the following format:

``` text
ASCENT SHOP — WEEKLY PROJECT REPORT

Reporting period:
Overall status: On track / At risk / Blocked

Completed this week:
- [Task ID] Task description
- [Task ID] Task description

In progress:
- [Task ID] Task description

Blocked:
- [Task ID] Blocker and required decision

Testing:
- Tests passed:
- Tests failed:
- Outstanding defects:

Business decisions required:
- Decision:
- Owner:
- Required date:

Next week's priorities:
1.
2.
3.

Risks and changes:
- Risk:
- Mitigation:
```

Progress should be measured using verified task completion and milestone
acceptance, not simply the number of commits or amount of code written.

------------------------------------------------------------------------

# 14. Immediate Next Step

Turn this plan into a GitHub Project with:

-   The 14 phases as grouped workstreams.
-   Every task as a GitHub issue.
-   Priorities, dependencies and acceptance criteria.
-   A development backlog ordered by execution sequence.
-   Separate technical, UI/UX, 3D/AR, business and QA workstreams.

Then execute Phase 0 and Phase 1 first. Keep work on a separate branch
and leave the current production code untouched.

**The first approval gate is the complete customized T-shirt test
order.** Once that works, proceed with the full implementation.

------------------------------------------------------------------------

# 15. Current Execution Checkpoint & Handoff

**Last updated:** 2026-12-04  
**Active integration branch:** `develop` (synced to `main`)  
**Source of truth for task statuses:** `docs/operations/github-project-backlog.csv` and `docs/testing/phase-1-validation.md`

### Completed Milestones
- **Phase 0 (`P0-01`..`P0-10`): Done (10/10)** — Repo audit, Firebase/3D/AR inventory, branching rules, coding conventions, and backlog pack complete.
- **Phase 1 (`P1-01`..`P1-12`): Done (12/12, Gate M1 cleared)** — Medusa v2 selected (`ADR-001`), Next.js App Router (`en`/`ar`/`ckb`), Supabase PostgreSQL 17 + RLS + `ascent_*` schema, Upstash Redis (`cache`, `event-bus`, `workflow-engine`, `locking`), and end-to-end PoC COD order (`POST /api/ascent/poc-orders` -> Medusa `POST /store/ascent/poc-orders` -> `ascent_design_projects` & `ascent_order_design_snapshots`) verified live.
- **Phase 2 (`P2-01`..`P2-11`, `P2-14`, `P2-15`): Done (13/15)** — `pnpm` monorepo (`apps/storefront`, `apps/commerce`, `packages/pricing`, `packages/integrations`, `packages/garment-engine`), shared `tsconfig.base.json`, GitHub Actions CI (`.github/workflows/ci.yml`), structured logger, Supabase Storage adapter, and forward DB migrations.
  - **Remaining in Phase 2 (`In Progress`):** `P2-12` (live Vercel preview deployment using `apps/storefront/vercel.json`) and `P2-13` (live persistent staging host for `apps/commerce/Dockerfile`).
- **Additional Implemented Foundations:**
  - `P6-01`: `@ascent/pricing` integer minor-unit USD/IQD pricing engine (`packages/pricing`).
  - `@ascent/garment-engine` (`packages/garment-engine`): 9-garment registry, PBR fabric normal maps, vertex cloth-sway shader, print-zone canvas textures, and mobile/software-WebGL rendering profile.
  - Storefront UI/UX (`apps/storefront`): Responsive RTL/LTR header & mobile navigation (`EN`/`AR`/`CKB` with `Plus Jakarta Sans`, `Cormorant Garamond`, `JetBrains Mono`, `Noto Sans Arabic`), `GarmentStage3D`, and initial `/products`, `/customize/[garment]`, `/cart`, `/checkout`, and `/order-confirmation/[orderId]` routes.
  - Medusa Admin (`apps/commerce`): Admin Dashboard accessible at `http://localhost:9000/app` with initial admin user created in Supabase Postgres.

- **Phase 3 (`P3-01`..`P3-15`): Implemented & Unit-Tested (`Testing` — pending live DB run)**
  - **Database schema, constraints, RLS & backup/restore (`P3-02`, `P3-14`, `P3-15`):** Added `infrastructure/database/002_ascent_phase3_commerce_schema.sql` (migration ledger, `ascent_customer_addresses`, `ascent_inventory_levels`, `ascent_inventory_movements`, `ascent_carts`, `ascent_cart_items`, `ascent_orders`, `ascent_order_items`, `trg_ascent_snapshot_immutable` trigger, partial unique indexes, `updated_at` triggers, and RLS on all Ascent tables), checksum-verified runner in `apps/commerce/src/scripts/apply-ascent-schema.ts`, plus `infrastructure/database/backup-db.sh`, `infrastructure/database/restore-db.sh`, and `docs/operations/backup-and-restore.md`.
  - **Catalog, variants, categories, collections, regions & seed (`P3-01`, `P3-03`, `P3-04`, `P3-09`, `P3-10`, `P3-11`):** Added `apps/commerce/src/lib/catalog-definition.ts` (9 canonical garments, 78 color/size SKUs, 4 trilingual categories, 3 collections, `IQ`/IQD & `INTL`/USD regions), idempotent Medusa v2 seed `apps/commerce/src/scripts/seed-phase3-commerce.ts`, and `GET /store/ascent/catalog`, `GET /store/ascent/regions`, and `/admin/ascent/inventory`.
  - **Customer accounts, Iraq addresses, persistent carts, designs & immutable orders (`P3-05`, `P3-06`, `P3-07`, `P3-08`, `P3-12`, `P3-13`):** Added Medusa route auth middleware (`apps/commerce/src/api/middlewares.ts`), 18 Iraqi governorates + phone validation (`apps/commerce/src/lib/iraq-address.ts`), ownership/domain validators (`auth-context.ts`, `commerce-domain.ts`), and full REST endpoints for `/store/ascent/me`, `/store/ascent/addresses`, `/store/ascent/designs`, `/store/ascent/carts` (+ `/items` & `/complete`), and `/store/ascent/orders`.
  - **Unit tests:** 13/13 passing across `apps/commerce/src/lib/phase3-commerce.test.ts`, `packages/pricing/src/index.test.ts`, and `packages/garment-engine/src/index.test.ts`.
  - **Env files filed locally (gitignored):** `apps/commerce/.env` and `apps/storefront/.env.local`.

### Where to Pick Up Next
1. **Run live Phase 3 DB verification in your local/staging monorepo shell** (moves `P3-01`..`P3-15` from `Testing` to `Done`):
   - `pnpm install`
   - `pnpm --filter @ascent/commerce db:migrate`
   - `pnpm --filter @ascent/commerce db:ascent-schema`
   - `pnpm --filter @ascent/commerce db:seed`
   - Run `infrastructure/database/backup-db.sh` and staging `restore-db.sh --confirm-restore` per `docs/operations/backup-and-restore.md`.
2. **Finish Phase 2 external hosting (`P2-12`, `P2-13`):** Connect Vercel preview and a persistent staging host for `@ascent/commerce`.
3. **Continue Phase 4–11:** Wire storefront PLP/PDP/Cart/Checkout (`Phase 4`) and Admin custom sections (`Phase 5`) to live Medusa catalog/cart/order workflows, followed by full Design Studio (`Phase 7`), GLB/UV 3D models (`Phase 8`), MediaPipe AR (`Phase 9`), payment/courier/AI adapters (`Phase 10`), and production dashboard (`Phase 11`).
