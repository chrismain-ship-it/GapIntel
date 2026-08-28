# GapIntel – Replit Build Specification
## Corn + Soybean Import, Field Ratings, Photos, Offline Storage, and Sync
### Version: Corn and Soybean Only

## 1. Project Goal

Build GapIntel as an offline-first Progressive Web App (PWA) for field use.

For this version, support only:
- Corn
- Soybean

Do NOT include Cotton in the user interface, database validation, import workflow, or crop-rating forms at this time.

The core workflow should be:

Home Page
→ Select Crop
→ View Locations
→ Add New Location
→ Enter Location Information
→ Import PDF / Excel / Photo
→ Review Imported Products
→ Create One Product Record Per Unique Hybrid/Variety
→ Enter Ratings, Photos, and Notes
→ Save Locally
→ Sync Automatically When Online

The app must continue to function when cellular service is unavailable.

---

# 2. Home Page

Create two large professional crop cards:

- Corn
- Soybean

Each card should open that crop's Location List screen.

The home page should:
- be mobile-friendly
- have large touch targets
- clearly show the GapIntel branding
- show whether the user is Online or Offline
- show sync status if local records are waiting to upload

Do not display a Cotton card.

---

# 3. Crop Location List

After selecting Corn or Soybean, show all saved locations for that crop.

Each location card should display:
- Location Name
- Brand / Supplier Name
- Date created or observation date
- Number of products
- Number of completed product records
- Sync status:
  - Synced
  - Pending
  - Offline Only
  - Sync Error

Functions:
- Search by Location Name
- Search by Brand / Supplier
- Sort newest first by default
- Tap a location to open it
- Floating `+` button in lower-right corner to add a new location

---

# 4. Add New Location Workflow

When the `+` button is pressed, open a New Location wizard.

## Step 1 – Location Information

Required fields:
- Crop
- Brand / Supplier Name
- Location Name
- Latitude
- Longitude

Optional but recommended fields:
- Observation Date
- Observer Name
- County
- State
- Location Notes

Buttons:
- `Get My Location`
- `Next`

### Get My Location Requirements

Use the browser/device Geolocation API.

When selected:
1. Request high-accuracy GPS.
2. Populate Latitude.
3. Populate Longitude.
4. Capture GPS accuracy in meters when available.
5. Allow latitude and longitude to be manually edited.
6. Save coordinates locally immediately.

If GPS permission is denied:
- show a clear warning
- keep latitude and longitude fields editable
- do not prevent the user from continuing

Recommended browser settings:

```javascript
navigator.geolocation.getCurrentPosition(
  successCallback,
  errorCallback,
  {
    enableHighAccuracy: true,
    timeout: 15000,
    maximumAge: 0
  }
);
```

---

# 5. Product Import

After the location information is entered, allow the user to import a product list.

Accepted formats:
- PDF
- XLSX
- XLS
- CSV
- JPG
- JPEG
- PNG
- HEIC when supported by the device/runtime

Buttons:
- `Choose File`
- `Take Photo`
- `Import`
- `Skip Import / Add Manually`

---

# 6. Required Product Fields to Extract

For every product, GapIntel must attempt to extract:

- Hybrid / Variety
- Trait(s)
- Relative Maturity (RM)

Optional source fields that should be preserved if present:
- Entry
- Plot ID
- Range
- Row
- Notes
- Source page
- Source worksheet

---

# 7. Relative Maturity Rules

## Corn
Store RM as TEXT.

Do not force numeric-only validation.

Examples:
- 108
- 111
- 116
- 118
- supplier-specific alphanumeric formats

## Soybean
Store RM as TEXT.

Do not store soybean RM as floating point.

This allows values such as:
- 3.7
- 4.2
- MG4.2
- 4.8X
- supplier-specific alphanumeric formats

Preserve what was imported unless the user edits it.

---

# 8. Import Column Alias Recognition

The importer should recognize common header variations, case-insensitively.

## Hybrid / Variety aliases
- Hybrid name
- Hybrid
- Variety
- Product
- Product name
- Entry name
- Entry
- Genetics

## Trait aliases
- Trait
- Traits
- Trait package
- Technology
- Technology package

## RM aliases
- RM
- Relative Maturity
- Relative maturity
- Maturity
- Maturity group
- MG

Optional layout aliases:
- ENTRY
- Plot ID
- Plot
- RANGE
- ROW
- Notes

---

# 9. Critical Deduplication Rule

Research trial files may contain the same hybrid or variety multiple times because it occurs in multiple:
- plots
- reps
- ranges
- rows
- blocks

GapIntel should NOT create a separate agronomic rating form for every replicated plot row.

Instead:

Create ONE editable product observation record per unique:

`Hybrid/Variety + Trait(s) + RM`

Use a normalized key:

```text
normalized hybrid/variety
+
normalized trait(s)
+
normalized RM
```

Example:

If a corn hybrid appears four times in the source file because it is planted in four different ranges, GapIntel should create:
- one product record
- one corn-rating form
- one photo gallery
- one notes area

But it should preserve all four original plot rows as source metadata.

---

# 10. Source Plot Metadata

Create a child table called `source_plot_rows`.

Preserve:
- Product
- Entry
- Plot ID
- Range
- Row
- Notes
- Source Page
- Source Worksheet
- Source Row Text

This information should be available under an optional:

`Imported Plot Details`

section.

It should not clutter the normal field-rating screen.

---

# 11. Excel / CSV Import

Preferred method:

1. Read workbook on backend.
2. Inspect all worksheets.
3. Detect likely header row.
4. Look for Hybrid/Variety + Trait + RM columns.
5. Ignore blank rows.
6. Preserve cell values as text where possible.
7. Normalize whitespace only.
8. Return results to the client for review.
9. Do NOT save automatically.

Recommended libraries:
- SheetJS / `xlsx`
- `papaparse` for CSV if desired

---

# 12. PDF Import

Use a two-stage method.

## Stage 1
Attempt native PDF text/table extraction.

## Stage 2
If:
- text is fragmented
- columns are not aligned
- rows cannot be reconstructed
- confidence is low
- PDF is scanned

then:
1. Render the PDF page as an image.
2. Use OCR / vision table extraction.
3. Reconstruct rows.
4. Return extracted products to the review screen.

Never assume all PDFs use the same format.

---

# 13. Photo / Scanned Sheet Import

The photo importer should handle:
- mobile phone photos
- shadows
- skew
- perspective distortion
- table borders
- highlighted rows
- handwriting outside the main table
- imperfect lighting

It should attempt to extract:
- Hybrid / Variety
- Trait(s)
- RM

The importer should ignore highlight colors and background shading.

Never silently discard uncertain rows.

---

# 14. Import Confidence

Each extracted row should return:

```typescript
{
  hybridVariety: string;
  traits?: string;
  rm?: string;
  entry?: string;
  plotId?: string;
  range?: string;
  row?: string;
  notes?: string;
  sourcePage?: number;
  sourceSheet?: string;
  sourceRowText?: string;
  confidence: number;
}
```

Confidence rules:

- 0.90–1.00 = Normal
- 0.70–0.89 = Review
- Below 0.70 = Needs Attention

---

# 15. Import Review Screen

Never write OCR/AI import results directly into the permanent database.

Show a review table:

| Include | Hybrid / Variety | Trait(s) | RM | Confidence | Source |
|---|---|---|---|---|---|

Allow:
- edit any field
- delete a row
- add a row manually
- select/deselect a row
- Select All
- detect likely duplicates
- save reviewed records

Button:
`Save Products to Location`

Validation:
- Hybrid / Variety required
- Trait(s) may be blank
- RM may be blank but should display a warning
- Corn and soybean RM remain text fields

---

# 16. Location Product List

After import, show all unique products at the location.

Each product row/card should show:
- Hybrid / Variety
- Trait(s)
- RM
- completion percentage
- photo count
- notes indicator
- sync status

Functions:
- Search
- Filter
- Sort
- Tap product
- Next Product
- Previous Product
- Quick Rate mode

---

# 17. Shared Product Screen Header

At the top of each Corn or Soybean product rating screen display:

- Hybrid / Variety
- Trait(s)
- RM
- Brand / Supplier
- Location Name
- GPS coordinates
- Observation Date
- Last Modified
- Sync status

Imported identity fields should be editable through an `Edit Product` action.

---

# 18. CORN RATING FORM

## 18.1 Corn Plant Characteristics

### Plant Height
Single-select:
- Short
- Medium
- Med-Tall
- Tall

### Ear Height
Single-select:
- Low
- Medium
- Med-High
- High

### Ear Flex
Single-select:
- Determinate
- Semi-Det
- Semi-Flex
- Flex

Use large segmented buttons or field-friendly option cards.

Do not use small dropdown menus unless necessary.

---

# 19. Corn 1–5 Agronomic Ratings

Scale:

- 1 = Excellent
- 2 = Very Good
- 3 = Average
- 4 = Below Average
- 5 = Poor

Fields:
- Emergence
- Early Vigor
- Root Rating
- Stalk Rating
- Staygreen
- Intactness
- Test Weight
- Drought Tolerance
- Drydown

Each field should have:

- Not Rated
- 1
- 2
- 3
- 4
- 5

Default = Not Rated.

Never default to 3.

---

# 20. Corn Disease Ratings

Use the same 1–5 scale:

- 1 = Excellent / highly tolerant
- 5 = Poor / highly susceptible

Fields:
- Greensnap
- Goss's Wilt
- Gray Leaf Spot
- Anthracnose
- NCLB
- Southern Rust
- Tar Spot
- Diplodia

Each should support:
- Not Rated
- 1
- 2
- 3
- 4
- 5

NCLB should appear only once.

---

# 21. Corn Harvest and Environment Ratings

Use:

- NR = Not Recommended
- R = Recommended
- HR = Highly Recommended

Also include an unselected `Not Rated` state so the database can distinguish:

`not evaluated`

from:

`evaluated and Not Recommended`

Fields:
- Dual Purpose
- Early Harvest
- Late Harvest
- High Yield Environment
- Low Yield Environment
- High pH Tolerance

UI:
- Not Rated
- NR
- R
- HR

---

# 22. SOYBEAN RATING FORM

## 22.1 Soybean Plant Characteristics

### Plant Height
Single-select:
- Short
- Medium
- Med-Tall
- Tall

### Plant Type
Single-select:
- Columnar
- Med-Bush
- Bush

### SCN Source
Text box.

Examples may be:
- PI88788
- Peking
- Other supplier-specific source

Do not restrict to a fixed list for now.

### PRR Gene
Text box.

Do not restrict to a fixed list for now.

### Flower Color
Single-select:
- White
- Purple

### Pod Color
Single-select:
- Red
- Gray
- Tan
- Light Tawny

### Hilum Color
Single-select:
- Buff
- Black

Note:
The requirement supplied as "Helium Color" is implemented here as `Hilum Color`, which is the soybean seed characteristic.

---

# 23. Soybean 1–5 Ratings

Use the same scale:

- 1 = Excellent
- 2 = Very Good
- 3 = Average
- 4 = Below Average
- 5 = Poor

Fields:
- PRR Field Tolerance
- Emergence
- Standability
- Stress Tolerance
- Iron Deficiency Chlorosis
- Brown Stem Rot
- Sudden Death Syndrome
- Soybean White Mold
- Frogeye Leaf Spot
- Southern Stem Canker

Each field should provide:
- Not Rated
- 1
- 2
- 3
- 4
- 5

Default = Not Rated.

---

# 24. Soybean Environment Ratings

Use:
- NR = Not Recommended
- R = Recommended
- HR = Highly Recommended

Also include:
- Not Rated

Fields:
- Low Yield Environment
- High Yield Environment

Values:
- Not Rated
- NR
- R
- HR

---

# 25. Soybean Yes / No Characteristics

Fields:
- Root Knot Nematode
- Excluder

Use:
- blank / Not Rated by default
- Yes
- No

Do not automatically default to No.

This prevents an untouched record from being interpreted as a confirmed negative.

---

# 26. Notes

Both Corn and Soybean product forms need a large multiline Notes field.

Requirements:
- autosave locally while typing
- preserve line breaks
- show last saved timestamp
- include notes in synchronization
- support offline use

Buttons:
- Save
- Save & Next

---

# 27. Product Photos

Every Corn and Soybean product observation must support multiple photos.

Buttons:
- `Take Photo`
- `Choose Photo`

Optional later:
- Photo Caption

Required behavior:

1. Capture image using device camera or image picker.
2. Save photo locally FIRST.
3. Create thumbnail.
4. Store photo metadata in IndexedDB.
5. Set upload status to `pending_upload`.
6. Allow user to continue working offline.
7. Upload later when network is available.
8. Mark as synced only after server confirms upload.

---

# 28. Photo Delete Behavior

Every thumbnail must have a delete/trash control.

When delete is pressed:
- ask for confirmation
- remove the photo from the visible gallery immediately after confirmation

If not yet synced:
- delete local blob
- remove pending upload task

If already synced:
- create a pending server-delete operation
- hide it locally
- remove server copy during next successful sync

Do not allow an accidental photo to remain in the permanent database.

---

# 29. Photo Storage

Use IndexedDB for offline photo storage.

Recommended:
- Dexie.js

Store:
- original local blob
- thumbnail blob
- local UUID
- product ID
- captured timestamp
- caption
- upload status
- remote URL after sync

Recommended image processing:
- retain sufficient resolution for agronomic review
- resize long edge to approximately 2000–2500 px when appropriate
- use JPEG or WebP compression
- preserve orientation

Do not rely on `localStorage` for images.

---

# 30. Offline-First PWA Architecture

GapIntel must function in fields with no cellular connectivity.

Use:
- Progressive Web App
- Service Worker
- IndexedDB
- Dexie.js or equivalent

Cache:
- app shell
- JS
- CSS
- icons
- core crop forms
- navigation

Offline functions must include:
- open previously loaded GapIntel
- create Corn location
- create Soybean location
- enter GPS if available
- enter manual coordinates
- import local Excel/PDF/image when technically supported
- add products manually
- enter ratings
- take photos
- select existing photos
- write notes
- save records
- navigate products

The user must never lose work because the internet disappears.

---

# 31. Sync Engine

Every locally created or modified record should contain:

- local UUID
- created_at
- updated_at
- sync_status
- optional server_id

Sync states:
- local_only
- pending
- syncing
- synced
- conflict
- failed

Recommended sync sequence:
1. Sync location
2. Sync products
3. Sync ratings
4. Sync notes
5. Upload photos
6. Sync photo deletion requests
7. Confirm server IDs
8. Mark local records synced

Use retry with exponential backoff.

Do not block normal data entry while sync is occurring.

---

# 32. Suggested Database Schema

## locations

```text
id UUID primary key
crop enum('corn','soybean')
brand_supplier_name text
location_name text
latitude decimal
longitude decimal
gps_accuracy_m decimal nullable
observation_date date nullable
observer text nullable
county text nullable
state text nullable
location_notes text nullable
created_at timestamp
updated_at timestamp
sync_status text
```

---

# 33. Products Table

```text
products

id UUID primary key
location_id UUID foreign key
hybrid_variety text
traits text nullable
rm text nullable
normalized_key text
source_import_id UUID nullable
created_at timestamp
updated_at timestamp
sync_status text
```

Recommended uniqueness constraint:

```text
location_id + normalized_key
```

---

# 34. Source Imports Table

```text
source_imports

id UUID primary key
location_id UUID foreign key
original_filename text
mime_type text
import_method text
imported_at timestamp
parser_version text
status text
```

Suggested import methods:
- excel
- csv
- pdf_text
- pdf_ocr
- image_ocr
- manual

---

# 35. Source Plot Rows Table

```text
source_plot_rows

id UUID primary key
source_import_id UUID foreign key
product_id UUID nullable
source_page integer nullable
source_sheet text nullable
entry text nullable
plot_id text nullable
range text nullable
row text nullable
source_notes text nullable
source_row_text text nullable
```

---

# 36. Corn Ratings Table

```text
corn_ratings

id UUID primary key
product_id UUID unique foreign key

plant_height text nullable
ear_height text nullable
ear_flex text nullable

emergence integer nullable
early_vigor integer nullable
root_rating integer nullable
stalk_rating integer nullable
staygreen integer nullable
intactness integer nullable
test_weight integer nullable
drought_tolerance integer nullable
drydown integer nullable

greensnap integer nullable
goss_wilt integer nullable
gray_leaf_spot integer nullable
anthracnose integer nullable
nclb integer nullable
southern_rust integer nullable
tar_spot integer nullable
diplodia integer nullable

dual_purpose text nullable
early_harvest text nullable
late_harvest text nullable
high_yield_environment text nullable
low_yield_environment text nullable
high_ph_tolerance text nullable

notes text nullable

created_at timestamp
updated_at timestamp
sync_status text
```

Validation:
- numeric ratings = NULL or integer 1–5
- recommendation fields = NULL or NR/R/HR

---

# 37. Soybean Ratings Table

```text
soybean_ratings

id UUID primary key
product_id UUID unique foreign key

plant_height text nullable
plant_type text nullable
scn_source text nullable
prr_gene text nullable
flower_color text nullable
pod_color text nullable
hilum_color text nullable

prr_field_tolerance integer nullable
emergence integer nullable
standability integer nullable
stress_tolerance integer nullable
iron_deficiency_chlorosis integer nullable
brown_stem_rot integer nullable
sudden_death_syndrome integer nullable
soybean_white_mold integer nullable
frogeye_leaf_spot integer nullable
southern_stem_canker integer nullable

low_yield_environment text nullable
high_yield_environment text nullable

root_knot_nematode boolean nullable
excluder boolean nullable

notes text nullable

created_at timestamp
updated_at timestamp
sync_status text
```

Validation:

Plant Height:
- Short
- Medium
- Med-Tall
- Tall

Plant Type:
- Columnar
- Med-Bush
- Bush

Flower Color:
- White
- Purple

Pod Color:
- Red
- Gray
- Tan
- Light Tawny

Hilum Color:
- Buff
- Black

1–5 fields:
- NULL or integer 1–5

Environment fields:
- NULL
- NR
- R
- HR

Yes/No fields:
- NULL
- true
- false

---

# 38. Photos Table

```text
photos

id UUID primary key
product_id UUID foreign key
local_blob_key text nullable
local_thumbnail_key text nullable
remote_url text nullable
caption text nullable
captured_at timestamp
upload_status text
delete_status text
created_at timestamp
updated_at timestamp
```

---

# 39. Backend API

Suggested endpoints:

```text
POST   /api/import/preview

POST   /api/locations
GET    /api/locations?crop=corn
GET    /api/locations?crop=soybean
GET    /api/locations/:id
PATCH  /api/locations/:id

POST   /api/locations/:id/products/import
POST   /api/locations/:id/products
GET    /api/locations/:id/products

GET    /api/products/:id
PATCH  /api/products/:id

PUT    /api/products/:id/corn-ratings
PUT    /api/products/:id/soybean-ratings

POST   /api/products/:id/photos
DELETE /api/photos/:id

POST   /api/sync/batch
```

All write endpoints should support client-generated UUIDs and be idempotent.

---

# 40. Import Preview Endpoint

`POST /api/import/preview`

Input:
- multipart file
- crop
- location temporary ID

Output:

```json
{
  "importId": "uuid",
  "rows": [
    {
      "hybridVariety": "PRODUCT NAME",
      "traits": "TRAIT",
      "rm": "RM",
      "entry": "1",
      "plotId": "1001",
      "range": "1",
      "row": "1",
      "confidence": 0.98,
      "sourcePage": 1
    }
  ]
}
```

Do not create product records until the user confirms the review table.

---

# 41. Product Normalization

Example:

```typescript
function normalizeValue(value = "") {
  return value
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function buildNormalizedProductKey(row) {
  return [
    normalizeValue(row.hybridVariety),
    normalizeValue(row.traits),
    normalizeValue(row.rm)
  ].join("|");
}
```

Use normalized values only for matching/deduplication.

Display and preserve the user's/imported original values.

---

# 42. Save Behavior

Every product rating screen must have:

- `Save`
- `Save & Next`

When pressed:

1. Validate only fields that have values.
2. Write changes to IndexedDB immediately.
3. Show:
   `Saved on this device`
4. Add record to sync queue.
5. If online, start background sync.
6. Never make the user wait for the server before continuing.
7. `Save & Next` should open the next product immediately.

---

# 43. Autosave

Autosave locally when:
- rating changes
- categorical choice changes
- Yes/No selection changes
- text field changes
- notes change
- photos are added/deleted

Recommended debounce:
- 300–1000 milliseconds

The explicit Save button should still remain.

---

# 44. Field-Use UI Rules

Use:
- large touch targets
- high contrast
- minimal typing
- sticky Save / Save & Next buttons
- Previous / Next product buttons
- persistent Online / Offline indicator
- sync icon
- visible photo count
- visible completion status

Avoid:
- tiny checkboxes
- dense desktop-only tables on phones
- mandatory dropdown opening for every rating
- full-screen sync loaders
- forcing server communication before allowing save

---

# 45. Recommended Product Rating UI

For 1–5 ratings, use a horizontal segmented control:

```text
Not Rated | 1 | 2 | 3 | 4 | 5
```

For NR/R/HR:

```text
Not Rated | NR | R | HR
```

For soybean Yes/No:

```text
Not Rated | Yes | No
```

For categorical characteristics, use large selectable pills/cards.

---

# 46. Corn Completion Calculation

A product should show progress without forcing all fields to be completed.

Example categories:
- Product identity
- Plant characteristics
- Agronomic ratings
- Disease ratings
- Harvest/environment
- Photos
- Notes

Completion should represent entered data, not mandatory completion.

---

# 47. Soybean Completion Calculation

Example categories:
- Product identity
- Plant characteristics
- Resistance/source characteristics
- Agronomic/disease ratings
- Environment
- Yes/No characteristics
- Photos
- Notes

Do not require all rating fields before Save.

---

# 48. Replit Development Phases

## Phase 1 – Base Application
Build:
- Corn card
- Soybean card
- crop location list
- add location
- GPS
- IndexedDB
- PWA/service worker
- offline status

Do not work on OCR yet.

---

## Phase 2 – Product Import
Build:
- XLSX
- XLS
- CSV
- import preview
- column detection
- product deduplication
- source plot row preservation
- manual product add/edit

Test thoroughly before moving on.

---

## Phase 3 – PDF + Photo Import
Build:
- PDF text extraction
- PDF OCR fallback
- mobile photo OCR
- table reconstruction
- confidence scoring
- import review

Do not bypass the review screen.

---

## Phase 4 – Corn Ratings
Build full Corn form:
- plant characteristics
- 1–5 agronomic ratings
- disease ratings
- NR/R/HR ratings
- notes
- Save
- Save & Next

---

## Phase 5 – Soybean Ratings
Build full Soybean form:
- plant height
- plant type
- SCN source
- PRR gene
- flower color
- pod color
- hilum color
- 1–5 ratings
- NR/R/HR environment ratings
- Root Knot Nematode Yes/No
- Excluder Yes/No
- notes
- Save
- Save & Next

---

## Phase 6 – Photos
Build:
- Take Photo
- Choose Photo
- multiple photos
- thumbnails
- delete
- offline blob storage
- pending upload state

---

## Phase 7 – Server Synchronization
Build:
- backend database
- sync queue
- retry
- upload confirmation
- photo upload
- delete synchronization
- conflict handling

---

## Phase 8 – Testing and Polish
Test:
- iPhone
- Android
- desktop browser
- offline mode
- slow connection
- loss of connection during save
- loss of connection during photo upload
- large import
- scanned PDF
- angled field photo
- duplicate hybrids
- duplicate varieties
- corrupted file
- denied GPS permission

---

# 49. Acceptance Tests

The build is not complete until these pass.

### Core
1. Homepage contains only Corn and Soybean.
2. Corn card opens Corn Locations.
3. Soybean card opens Soybean Locations.
4. `+` creates a new location.
5. Brand / Supplier Name works.
6. Location Name works.
7. Get My Location fills latitude/longitude where browser permission allows.
8. Manual coordinates remain possible.

### Import
9. XLSX import finds Hybrid/Variety, Trait, and RM.
10. PDF import finds the same fields.
11. Photo of printed plot sheet can produce a reviewable product list.
12. Imported data is not permanently saved before review.
13. User can correct OCR errors.
14. Replicated plot rows consolidate to one product rating record.
15. Original Plot ID / Range / Row information is preserved.

### Corn
16. All Corn categorical fields work.
17. All Corn 1–5 fields work.
18. All Corn disease fields work.
19. All Corn NR/R/HR fields work.
20. Unrated fields remain NULL / Not Rated.

### Soybean
21. Plant Height supports Short, Medium, Med-Tall, Tall.
22. Plant Type supports Columnar, Med-Bush, Bush.
23. SCN Source accepts free text.
24. PRR Gene accepts free text.
25. Flower Color supports White/Purple.
26. Pod Color supports Red/Gray/Tan/Light Tawny.
27. Hilum Color supports Buff/Black.
28. All requested 1–5 soybean fields work.
29. Low Yield Environment supports Not Rated/NR/R/HR.
30. High Yield Environment supports Not Rated/NR/R/HR.
31. Root Knot Nematode supports Not Rated/Yes/No.
32. Excluder supports Not Rated/Yes/No.

### Photos
33. Multiple photos can be captured per product.
34. Photos remain available offline.
35. Mistaken photos can be deleted.
36. Photos sync when internet returns.
37. Local photo is not considered synced until server confirms upload.

### Offline
38. Ratings survive browser refresh while offline.
39. Notes survive browser refresh while offline.
40. New locations survive offline.
41. New products survive offline.
42. Save does not require internet.
43. Save & Next works offline.
44. Sync resumes automatically after reconnect.

---

# 50. Instruction to Replit Agent

Implement this specification in phases.

Do not attempt to build every phase in one operation.

After each phase:
1. run the application
2. test the new functionality
3. fix errors
4. preserve already-working functionality
5. commit/save a stable checkpoint
6. move to the next phase only after the current phase works

Do not remove existing GapIntel functionality unless it directly conflicts with this specification.

Do not add Cotton at this time.

Keep the code modular so Cotton or other crops can be added later without rewriting the import, photo, GPS, offline, or sync systems.
