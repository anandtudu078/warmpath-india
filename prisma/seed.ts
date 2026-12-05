import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL must be set before seeding the database.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const contacts: Prisma.ContactCreateInput[] = [
  {
    name: "Ananya Rao",
    email: "ananya.rao@example.com",
    role: "Chief Financial Officer",
    company: "Razorpay",
    location: "Bengaluru, India",
    school: "Indian Institute of Management Bangalore",
    interests: ["fintech", "payments", "women in leadership"],
    tags: ["finance", "operator", "India"],
  },
  {
    name: "Rohan Mehta",
    email: "rohan.mehta@example.com",
    role: "Managing Director",
    company: "Peak XV Partners",
    location: "Mumbai, India",
    school: "Indian Institute of Technology Bombay",
    interests: ["venture capital", "SaaS", "founder mentoring"],
    tags: ["investor", "venture capital", "India"],
  },
  {
    name: "Aditi Kulkarni",
    email: "aditi.kulkarni@example.com",
    role: "Investment Director",
    company: "Temasek",
    location: "Singapore",
    school: "The Wharton School, University of Pennsylvania",
    interests: ["growth equity", "climate technology", "fintech"],
    tags: ["investor", "private equity", "Asia"],
  },
  {
    name: "Vikram Sethi",
    email: "vikram.sethi@example.com",
    role: "Partner",
    company: "Deloitte India",
    location: "Gurugram, India",
    school: "Shri Ram College of Commerce, University of Delhi",
    interests: ["corporate strategy", "M&A", "public markets"],
    tags: ["consulting", "finance", "India"],
  },
  {
    name: "Neha Iyer",
    email: "neha.iyer@example.com",
    role: "Vice President, Corporate Development",
    company: "Flipkart",
    location: "Bengaluru, India",
    school: "Indian Institute of Management Calcutta",
    interests: ["e-commerce", "M&A", "consumer brands"],
    tags: ["corporate", "strategy", "India"],
  },
  {
    name: "Arjun Malhotra",
    email: "arjun.malhotra@example.com",
    role: "Principal",
    company: "Nexus Venture Partners",
    location: "New Delhi, India",
    school: "Indian Institute of Technology Delhi",
    interests: ["enterprise software", "early-stage investing", "AI"],
    tags: ["investor", "venture capital", "enterprise"],
  },
  {
    name: "Meera Nair",
    email: "meera.nair@example.com",
    role: "Director of Finance",
    company: "Freshworks",
    location: "Chennai, India",
    school: "University of Madras",
    interests: ["SaaS finance", "women in technology", "mentorship"],
    tags: ["finance", "SaaS", "operator"],
  },
  {
    name: "Kabir Khanna",
    email: "kabir.khanna@example.com",
    role: "Executive Director, Investment Banking",
    company: "Avendus Capital",
    location: "Mumbai, India",
    school: "Indian Institute of Management Ahmedabad",
    interests: ["investment banking", "capital markets", "startups"],
    tags: ["investment banking", "finance", "India"],
  },
  {
    name: "Sana Qureshi",
    email: "sana.qureshi@example.com",
    role: "Chief Investment Officer",
    company: "Aavishkaar Capital",
    location: "Mumbai, India",
    school: "Tata Institute of Social Sciences",
    interests: ["impact investing", "financial inclusion", "rural enterprise"],
    tags: ["impact", "investor", "India"],
  },
  {
    name: "Dev Patel",
    email: "dev.patel@example.com",
    role: "Head of Strategy and Finance",
    company: "PhonePe",
    location: "Bengaluru, India",
    school: "Indian Institute of Technology Kharagpur",
    interests: ["digital payments", "financial products", "analytics"],
    tags: ["fintech", "strategy", "operator"],
  },
  {
    name: "Isha Banerjee",
    email: "isha.banerjee@example.com",
    role: "Investment Principal",
    company: "Chiratae Ventures",
    location: "Bengaluru, India",
    school: "Indian Institute of Management Lucknow",
    interests: ["health technology", "consumer internet", "seed investing"],
    tags: ["investor", "venture capital", "India"],
  },
  {
    name: "Karan Bhatia",
    email: "karan.bhatia@example.com",
    role: "Managing Director",
    company: "Goldman Sachs",
    location: "New York, USA",
    school: "Columbia Business School",
    interests: ["investment banking", "fintech", "emerging markets"],
    tags: ["finance", "banking", "global"],
  },
  {
    name: "Priya Menon",
    email: "priya.menon@example.com",
    role: "Corporate Treasurer",
    company: "Tata Consultancy Services",
    location: "Mumbai, India",
    school: "Indian Institute of Management Kozhikode",
    interests: ["treasury", "foreign exchange", "women in finance"],
    tags: ["corporate", "finance", "India"],
  },
  {
    name: "Sameer Desai",
    email: "sameer.desai@example.com",
    role: "Partner, Private Equity",
    company: "EQT",
    location: "London, UK",
    school: "London Business School",
    interests: ["private equity", "business services", "responsible investing"],
    tags: ["investor", "private equity", "global"],
  },
  {
    name: "Kavya Srinivasan",
    email: "kavya.srinivasan@example.com",
    role: "Chief Executive Officer",
    company: "CRED",
    location: "Bengaluru, India",
    school: "National Institute of Technology Tiruchirappalli",
    interests: ["consumer fintech", "product design", "founder communities"],
    tags: ["founder", "fintech", "India"],
  },
  {
    name: "Nikhil Verma",
    email: "nikhil.verma@example.com",
    role: "Director, Corporate Finance",
    company: "Reliance Industries",
    location: "Mumbai, India",
    school: "Indian Institute of Management Indore",
    interests: ["corporate finance", "energy transition", "infrastructure"],
    tags: ["corporate", "finance", "India"],
  },
  {
    name: "Tara Mukherjee",
    email: "tara.mukherjee@example.com",
    role: "General Partner",
    company: "Lightspeed Venture Partners",
    location: "San Francisco, USA",
    school: "Stanford Graduate School of Business",
    interests: ["enterprise software", "AI infrastructure", "founder coaching"],
    tags: ["investor", "venture capital", "global"],
  },
  {
    name: "Omar Farooq",
    email: "omar.farooq@example.com",
    role: "Chief Financial Officer",
    company: "Careem",
    location: "Dubai, UAE",
    school: "American University of Beirut",
    interests: ["mobility", "payments", "Middle East startups"],
    tags: ["finance", "operator", "global"],
  },
  {
    name: "Rachel Kim",
    email: "rachel.kim@example.com",
    role: "Managing Director, Growth Investing",
    company: "General Atlantic",
    location: "New York, USA",
    school: "Harvard Business School",
    interests: ["growth equity", "healthcare", "global markets"],
    tags: ["investor", "growth equity", "global"],
  },
  {
    name: "Daniel Okafor",
    email: "daniel.okafor@example.com",
    role: "Chief Financial Officer",
    company: "Flutterwave",
    location: "Lagos, Nigeria",
    school: "University of Lagos",
    interests: ["cross-border payments", "African fintech", "financial access"],
    tags: ["finance", "fintech", "Africa"],
  },
  {
    name: "Sofia Alvarez",
    email: "sofia.alvarez@example.com",
    role: "Investment Director",
    company: "Mubadala Investment Company",
    location: "Abu Dhabi, UAE",
    school: "IE Business School",
    interests: ["sovereign investing", "renewable energy", "technology"],
    tags: ["investor", "infrastructure", "global"],
  },
  {
    name: "Michael Chen",
    email: "michael.chen@example.com",
    role: "Partner, Technology Investment Banking",
    company: "Morgan Stanley",
    location: "Hong Kong",
    school: "University of Hong Kong",
    interests: ["technology M&A", "capital markets", "Asia Pacific"],
    tags: ["banking", "finance", "Asia"],
  },
  {
    name: "Emily Carter",
    email: "emily.carter@example.com",
    role: "Chief Operating Officer",
    company: "Stripe",
    location: "Dublin, Ireland",
    school: "University of Oxford",
    interests: ["payments infrastructure", "operations", "developer tools"],
    tags: ["operator", "fintech", "global"],
  },
  {
    name: "Lucas Weber",
    email: "lucas.weber@example.com",
    role: "Principal, Growth Equity",
    company: "Eurazeo",
    location: "Paris, France",
    school: "HEC Paris",
    interests: ["growth investing", "climate tech", "European startups"],
    tags: ["investor", "growth equity", "Europe"],
  },
  {
    name: "Grace Tan",
    email: "grace.tan@example.com",
    role: "Managing Partner",
    company: "Vertex Ventures Southeast Asia and India",
    location: "Singapore",
    school: "National University of Singapore",
    interests: ["venture capital", "consumer technology", "women founders"],
    tags: ["investor", "venture capital", "Asia"],
  },
  {
    name: "Ethan Brooks",
    email: "ethan.brooks@example.com",
    role: "Vice President, Corporate Development",
    company: "Salesforce",
    location: "San Francisco, USA",
    school: "University of California, Berkeley",
    interests: ["enterprise SaaS", "strategic partnerships", "M&A"],
    tags: ["corporate", "technology", "global"],
  },
  {
    name: "Olivia Martins",
    email: "olivia.martins@example.com",
    role: "Investment Partner",
    company: "Naspers",
    location: "Cape Town, South Africa",
    school: "University of Cape Town",
    interests: ["technology investing", "marketplaces", "emerging markets"],
    tags: ["investor", "technology", "Africa"],
  },
  {
    name: "Noah Williams",
    email: "noah.williams@example.com",
    role: "Chief Financial Officer",
    company: "Wise",
    location: "London, UK",
    school: "University of Cambridge",
    interests: ["cross-border finance", "payments", "financial transparency"],
    tags: ["finance", "fintech", "global"],
  },
  {
    name: "Maya Kapoor",
    email: "maya.kapoor@example.com",
    role: "Partner, Investment Banking",
    company: "JPMorgan Chase",
    location: "New York, USA",
    school: "New York University Stern School of Business",
    interests: ["capital raising", "financial technology", "mentoring"],
    tags: ["banking", "finance", "global"],
  },
  {
    name: "Elliot Fraser",
    email: "elliot.fraser@example.com",
    role: "Director, Sustainable Finance",
    company: "HSBC",
    location: "Singapore",
    school: "University of Edinburgh",
    interests: ["sustainable finance", "green bonds", "Asia markets"],
    tags: ["finance", "sustainability", "Asia"],
  },
];

async function main() {
  for (const contact of contacts) {
    const existing = await prisma.contact.findFirst({
      where: { ownerUserId: null, email: contact.email },
      select: { id: true },
    });

    if (existing) {
      await prisma.contact.update({
        where: { id: existing.id },
        data: {
          name: contact.name,
          role: contact.role,
          company: contact.company,
          location: contact.location,
          school: contact.school,
          interests: contact.interests,
          tags: contact.tags,
        },
      });
    } else {
      await prisma.contact.create({ data: contact });
    }
  }

  console.info(`Seeded ${contacts.length} demo contacts.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });