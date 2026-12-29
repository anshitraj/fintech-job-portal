import startups from "./startups.json" with { type: "json" };

// Provider, board identifier, public domain, sector code, display name.
const sectors = {
  P: "Payments",
  B: "Banking",
  C: "Crypto & Web3",
  I: "Insurance",
  W: "Investments",
  L: "Lending",
  F: "Financial software",
  R: "Risk & compliance",
};
const list = `
a solanalabs solanalabs.com C Solana Labs
d yeno yeno.market W YeNo Markets
a careers.mural muralpay.com P Mural
a hyperbolic hyperbolic.xyz C Hyperbolic
d razer razer.com P Razer
d onemoney 1money.com P 1Money
d pine pinelabs.com P Pine Labs
d npci npci.org.in P NPCI
d credit91 credit91.com L Credit91
d atlantic atlanticcouncil.org F Atlantic Council
d flint flint.trade C Flint Labs
d cyclops cyclops.io P Cyclops
d range range.org R Range
d bamboo bambooworks.io P Bamboo Works
d wipro wipro.com C Wipro
d dpt dpt.xyz P DPT Pay
d triple triplespeed.com P Triplespeed
d bnb bnbchain.org C BNB Chain
d spartan spartangroup.io C The Spartan Group
d triton triton.one C Triton One
d icopax icopax.com C ICOPAX
d eko ekosecurities.com W Eko Securities
d m2p m2pfintech.com P M2P Fintech
d decentro decentro.tech P Decentro
d niyo goniyo.com B Niyo
d fsb fsbfinancial.com B First State Bank
a drivewealth drivewealth.com W DriveWealth
a ElevenLabs elevenlabs.io P ElevenLabs
g bluevineisrael bluevine.com B Bluevine
l payugpo payu.in P PayU GPO
l paytmpayments paytm.com P Paytm Payments Services
u starling-bank starlingbank.com B Starling
y case smallcase.com W CASE Platforms
a dune dune.com C Dune
a paxos paxos.com C Paxos
a pliant getpliant.com P Pliant
a slash-financial slash.com B Slash
a trm-labs trmlabs.com R TRM Labs
b busha busha.io C Busha
g bluevineindia bluevine.com B Bluevine
g bluevineus bluevine.com B Bluevine
g openfx openfx.com P OpenFX
g pay2dc paypay.ne.jp P PayPay India
g straitsx straitsx.com P StraitsX
k cashfree cashfree.com P Cashfree Payments
l moonpay moonpay.com C MoonPay
t careers.bitrefill.com bitrefill.com C Bitrefill
t crossmint.na.teamtailor.com crossmint.com C Crossmint
a airwallex airwallex.com P Airwallex
a alchemy alchemy.com C Alchemy
a campfire campfire.ai F Campfire
a cointracker cointracker.io C CoinTracker
a column column.com B Column
a kalshi kalshi.com W Kalshi
a kraken.com kraken.com C Kraken
a ledger ledger.com C Ledger
a lightspark lightspark.com P Lightspark
a middesk middesk.com R Middesk
a mollie mollie.com P Mollie
a opensea opensea.io C OpenSea
a paradigm paradigm.xyz C Paradigm
a pennylane pennylane.com F Pennylane
a persona withpersona.com R Persona
a phantom phantom.com C Phantom
a plaid plaid.com F Plaid
a rain rain.xyz C Rain
a ramp ramp.com F Ramp
a runway runway.com F Runway
a sardine sardine.ai R Sardine
a slope slopepay.com L Slope
a uniswap uniswap.org C Uniswap Labs
a unit unit.co B Unit
a valon valon.com L Valon
a wealthsimple wealthsimple.com W Wealthsimple
a xero xero.com F Xero
a zip ziphq.com F Zip
g adyen adyen.com P Adyen
g affirm affirm.com L Affirm
g alloy alloy.com R Alloy
g alpaca alpaca.markets W Alpaca
g betterment betterment.com W Betterment
g billcom bill.com F BILL
g bitgo bitgo.com C BitGo
g bitpanda bitpanda.com C Bitpanda
g blend blend.com L Blend
g block block.xyz P Block
g blockchain blockchain.com C Blockchain.com
g brex brex.com F Brex
g capitalontap capitalontap.com L Capital on Tap
g carta carta.com W Carta
g chime chime.com B Chime
g clearstreet clearstreet.io W Clear Street
g coalition coalitioninc.com I Coalition
g coinbase coinbase.com C Coinbase
g consensys consensys.io C Consensys
g copperco copper.co C Copper
g dvtrading dvtrading.co W DV Trading
g earnin earnin.com L EarnIn
g falconx falconx.io C FalconX
g figure figure.com L Figure
g fireblocks fireblocks.com C Fireblocks
g flex getflex.com L Flex
g flowtraders flowtraders.com W Flow Traders
g gemini gemini.com C Gemini
g groww groww.in W Groww
g gusto gusto.com F Gusto
g imc imc.com W IMC Trading
g janestreet janestreet.com W Jane Street
g jumptrading jumptrading.com W Jump Trading
g lithic lithic.com P Lithic
g mercury mercury.com B Mercury
g moniepoint moniepoint.com B Moniepoint
g monzo monzo.com B Monzo
g n26 n26.com B N26
g okx okx.com C OKX
g oscar hioscar.com I Oscar Health
g payoneer payoneer.com P Payoneer
g pieinsurance pieinsurance.com I Pie Insurance
g pitchbookdata pitchbook.com W PitchBook
g point72 point72.com W Point72
g razorpaysoftwareprivatelimited razorpay.com P Razorpay
g ripple ripple.com C Ripple
g robinhood robinhood.com W Robinhood
g sofi sofi.com B SoFi
g stone stone.com.br P Stone
g stripe stripe.com P Stripe
g tamara tamara.co L Tamara
g tastytrade tastytrade.com W tastytrade
g tide tide.co B Tide
g toast toasttab.com P Toast
g towerresearchcapital tower-research.com W Tower Research Capital
g upstart upstart.com L Upstart
g virtu virtu.com W Virtu Financial
g worldquant worldquant.com W WorldQuant
g xendit xendit.co P Xendit
l ambergroup ambergroup.io C Amber Group
l anchorage anchorage.com C Anchorage Digital
l binance binance.com C Binance
l capital capital.com W Capital.com
l coins coins.ph C Coins.ph
l cred cred.club P CRED
l crypto crypto.com C Crypto.com
l fampay famapp.in P Fam
l floqast floqast.com F FloQast
l neon neon.com.br B Neon
l paytm paytm.com P Paytm
l wealthfront wealthfront.com W Wealthfront
l zeta zeta.tech F Zeta
l zopa zopa.com B Zopa
s Experian experian.com R Experian
s LegalAndGeneral legalandgeneral.com I Legal & General
s MUFGInvestorServices mufg-investorservices.com W MUFG Investor Services
s PHONEPELIMITED phonepe.com P PhonePe
s NatixisInPortugal natixis.com B Natixis
s ScalableGmbH scalable.capital W Scalable Capital
s StandardBankGroup standardbank.com B Standard Bank
s Swissquote swissquote.com B Swissquote
s Wise wise.com P Wise
s Xplor xplortechnologies.com P Xplor
w barclays.wd3/External_Career_Site_Barclays barclays.com B Barclays
w bmo.wd3/External bmo.com B BMO
w td.wd3/TD_Bank_Careers td.com B TD Bank
`;
export const sources = list
  .trim()
  .split("\n")
  .map((line) => {
    const [provider, board, domain, sector, ...name] = line.split(" ");
    return {
      provider,
      board,
      domain,
      sector: sectors[sector],
      company: name.join(" "),
      key: provider + "-" + board.replace("/", "-"),
    };
  });
// Only boards identified from the employer's own site enter the refresh queue.
for (const { name, domain, sector, feed } of startups) {
  if (!feed) continue;
  const [provider, board] = feed.split(":");
  const key = provider + "-" + board;
  if (sources.some((s) => s.key.toLowerCase() === key.toLowerCase())) {
    throw Error("Duplicate careers board " + key);
  }
  sources.push({ provider, board, domain, sector, company: name, key, startup: true });
}
export function endpoint({ provider, board }, offset = 0) {
  return {
    m: "https://" + board + ".careers-page.com/",
    yc: "https://www.ycombinator.com/companies/" + board + "/jobs",
    y: "https://binary.so/" + board,
    u: "https://apply.workable.com/api/v1/widget/accounts/" + board + "?details=true",
    b: "https://" + board + ".breezy.hr/json",
    k: "https://careers.kula.ai/" + board,
    t: "https://" + board + "/jobs",
    g: "https://boards-api.greenhouse.io/v1/boards/" + board + "/jobs?content=true",
    a: "https://api.ashbyhq.com/posting-api/job-board/" + board + "?includeCompensation=true",
    l: "https://api.lever.co/v0/postings/" + board + "?mode=json",
    s:
      "https://api.smartrecruiters.com/v1/companies/" +
      board +
      "/postings?limit=100&offset=" +
      offset,
  }[provider];
}
