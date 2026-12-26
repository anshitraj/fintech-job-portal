// A discovery label can only decorate a current, independently retrieved opening.
// Keep personal profiles, contact information and unconfirmed leads off the public site.
const channels = new Map(
  Object.entries({
    "a-slash-financial:f772d569-0906-4934-a827-546862bbc993": ["LinkedIn"],
    "a-ElevenLabs:e4e0450f-d139-4f8e-b210-2f326a680d90": ["LinkedIn"],
    "g-straitsx:5033059101": ["LinkedIn"],
    "t-crossmint.na.teamtailor.com:739589": ["LinkedIn"],
    "g-stripe:8190057": ["LinkedIn", "X"],
    "g-coinbase:8164730": ["LinkedIn"],
    "g-coinbase:8356842": ["LinkedIn"],
    "a-trm-labs:45d1bb73-86bf-4018-9f55-fd6752f47625": ["LinkedIn"],
    "g-pay2dc:4702609006": ["LinkedIn"],
    "a-pliant:cfb89e68-fa39-4613-b19a-9d390acb4187": ["X"],
    "g-coinbase:8433712": ["X"],
    "u-starling-bank:656B3EBB42": ["X"],
    "a-dune:bdbaa819-db6e-46d7-9aab-cb2c824dacb5": ["X"],
    "t-careers.bitrefill.com:8608934": ["X"],
    "s-PHONEPELIMITED:1000000000007254": ["X"],
    "s-PHONEPELIMITED:1000000000008144": ["X"],
    "k-cashfree:28806": ["X"],
    "g-razorpaysoftwareprivatelimited:4762418005": ["X"],
    "g-groww:5080412101": ["X"],
    "g-groww:5059901101": ["X"],
    "g-groww:5042260101": ["X"],
    "l-paytm:33107df9-3a98-4aef-b5b1-a99185fe1358": ["X"],
    "l-paytm:e3c540e6-83f6-442e-a8ad-4943d0e49aba": ["X"],
    "g-openfx:4604051008": ["X"],
    "g-razorpaysoftwareprivatelimited:4750360005": ["X"],
    "y-case:rvnqg5A": ["X"],
    "y-case:wSqalZe": ["X"],
    "y-case:oqZ8xHU": ["X"],
    "y-case:zJ3Cy8Y": ["X"],
    "y-case:FRK0VWl": ["X"],
    "y-case:Lk8K76G": ["X"],
    "y-case:C5CZ12W": ["X"],
    "y-case:0COIwrk": ["X"],
    "y-case:bqHZtGp": ["X"],
    "y-case:UTtR9dQ": ["X"],
    "y-case:VkJ8IuK": ["X"],
    "y-case:5Sa8ery": ["X"],
    "y-case:CPB23ec": ["X"],
    "b-busha:0cd5149afb2501": ["X"],
  }),
);
export function discovery(id) {
  return channels.get(id) ?? [];
}
export function sharedOn(id, filter) {
  const values = discovery(id);
  return !filter || (filter === "Social" ? values.length > 0 : values.includes(filter));
}
