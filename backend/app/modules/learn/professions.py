"""The fixed list of profession groups Learn shares work across.

Searches, explainers and labs are shared per group, so the list is finite. Each person
follows at most two: the group of the job they want first, their current field second.

`keywords` map job titles to a group when the AI is off (whole words, lower case).
`searches` are the only words ever sent to a web search service: they come from this
list, never from anyone's CV.
"""

from __future__ import annotations

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class ProfessionGroup:
    key: str
    label: str
    keywords: tuple[str, ...]
    searches: tuple[str, ...]
    technical: bool = False


def _g(
    key: str, label: str, keywords: str, searches: str, *, technical: bool = False
) -> ProfessionGroup:
    return ProfessionGroup(
        key=key,
        label=label,
        keywords=tuple(word.strip() for word in keywords.split(",") if word.strip()),
        searches=tuple(query.strip() for query in searches.split(";") if query.strip()),
        technical=technical,
    )


GROUPS: tuple[ProfessionGroup, ...] = (
    _g(
        "software_engineering",
        "Software engineering",
        "software, developer, programmer, frontend, front end, backend, back end, full stack, "
        "fullstack, mobile, android, ios, web developer, devops, sre, site reliability, qa, "
        "test engineer, tester, engineer software, coder",
        "AI coding assistant new release; AI tools for software developers; LLM API developers "
        "tutorial; AI agents for programming",
        technical=True,
    ),
    _g(
        "data_ai",
        "Data science and AI",
        "data scientist, machine learning, ml engineer, ai engineer, deep learning, nlp, "
        "computer vision, research scientist, ai researcher, mlops, llm, applied scientist",
        "new open model release; LLM fine-tuning tutorial; AI agents framework release; "
        "machine learning engineering new tool",
        technical=True,
    ),
    _g(
        "data_analytics",
        "Data analysis and BI",
        "data analyst, business intelligence, bi developer, bi analyst, analytics, reporting "
        "analyst, power bi, tableau, insights analyst, data engineer",
        "AI for data analysis; AI in Excel and Power BI; AI tools for business intelligence",
        technical=True,
    ),
    _g(
        "it_infrastructure",
        "IT support and infrastructure",
        "it support, helpdesk, help desk, system administrator, sysadmin, network engineer, "
        "infrastructure, cloud engineer, it executive, it officer, it manager, technician it, "
        "desktop support, database administrator",
        "AI for IT operations; AI tools for system administrators; Microsoft Copilot for IT admins",
        technical=True,
    ),
    _g(
        "cybersecurity",
        "Cybersecurity",
        "security analyst, cybersecurity, cyber security, soc, penetration tester, pentester, "
        "information security, security engineer, grc",
        "AI in cybersecurity tools; AI security threats new; LLM security best practices",
        technical=True,
    ),
    _g(
        "product_management",
        "Product management",
        "product manager, product owner, product lead, head of product, product executive",
        "AI tools for product managers; building AI products guide",
    ),
    _g(
        "ux_design",
        "UX and product design",
        "ux, ui, ui/ux, product designer, interaction designer, user researcher, ux writer",
        "AI tools for UX designers; Figma AI features; AI in user research",
    ),
    _g(
        "creative_design",
        "Graphic and creative design",
        "graphic designer, designer, illustrator, art director, creative, multimedia, "
        "video editor, animator, photographer, motion designer",
        "AI image generation tools for designers; AI video editing tools; Canva AI features",
    ),
    _g(
        "content_media",
        "Content, writing and media",
        "writer, copywriter, content, editor, journalist, reporter, communications, "
        "public relations, pr executive, social media, producer, translator",
        "AI writing tools for content creators; AI in journalism newsroom; AI translation tools",
    ),
    _g(
        "marketing",
        "Marketing",
        "marketing, brand, digital marketing, seo, sem, growth, campaign, performance marketing, "
        "marketing executive, ecommerce marketing, crm executive",
        "AI marketing tools new; generative AI for marketers; AI for SEO and ads",
    ),
    _g(
        "sales",
        "Sales and business development",
        "sales, business development, account manager, account executive, key account, "
        "pre-sales, presales, sales executive, relationship manager",
        "AI tools for sales teams; AI sales prospecting; CRM AI features",
    ),
    _g(
        "customer_service",
        "Customer service",
        "customer service, customer support, call centre, call center, contact centre, "
        "customer success, customer experience, service desk",
        "AI for customer service agents; AI chatbots for customer support",
    ),
    _g(
        "hr",
        "HR and recruitment",
        "human resources, hr, recruiter, recruitment, talent acquisition, people partner, "
        "payroll, learning and development, training executive, hr executive",
        "AI in recruitment tools; AI for HR teams; AI in learning and development",
    ),
    _g(
        "accounting",
        "Accounting and audit",
        "accountant, accounting, audit, auditor, tax, account executive finance, "
        "accounts payable, accounts receivable, bookkeeper, chartered accountant",
        "AI tools for accountants; AI in auditing; AI for bookkeeping and tax",
    ),
    _g(
        "finance_banking",
        "Finance and banking",
        "finance, financial analyst, banker, banking, credit, investment, treasury, "
        "risk analyst, compliance, actuary, fp&a, wealth, loan, underwriter, insurance",
        "AI in banking; AI tools for financial analysts; AI in insurance",
    ),
    _g(
        "teaching",
        "Teaching",
        "teacher, tutor, guru, educator, lecturer school, preschool, kindergarten, "
        "special education, teaching assistant",
        "AI tools for teachers; AI in the classroom guide; AI lesson planning",
    ),
    _g(
        "higher_education",
        "Lecturers and researchers",
        "lecturer, professor, researcher, research assistant, postdoc, academic, phd, "
        "research fellow",
        "AI tools for academic research; AI for literature review; AI in universities",
    ),
    _g(
        "legal",
        "Legal",
        "lawyer, legal, advocate, solicitor, paralegal, counsel, legal executive, "
        "company secretary, chambering",
        "AI tools for lawyers; legal AI new release; AI contract review",
    ),
    _g(
        "nursing",
        "Nursing",
        "nurse, nursing, staff nurse, jururawat, midwife, matron, clinical nurse",
        "AI for nurses; AI in nursing care; AI clinical documentation",
    ),
    _g(
        "medicine",
        "Doctors and clinicians",
        "doctor, physician, medical officer, surgeon, specialist, clinician, dentist, "
        "general practitioner, gp, resident, houseman",
        "AI for doctors; clinical AI tools; AI in medical diagnosis",
    ),
    _g(
        "allied_health",
        "Pharmacy and allied health",
        "pharmacist, physiotherapist, radiographer, dietitian, medical laboratory, "
        "optometrist, occupational therapist, speech therapist, healthcare assistant",
        "AI in pharmacy; AI in radiology and imaging; AI for allied health",
    ),
    _g(
        "healthcare_admin",
        "Healthcare administration",
        "medical records, clinic manager, hospital administrator, healthcare admin, "
        "medical coder, patient services, health information",
        "AI in hospital administration; AI for medical coding",
    ),
    _g(
        "civil_engineering",
        "Civil and structural engineering",
        "civil engineer, structural engineer, geotechnical, site engineer, quantity surveyor, "
        "surveyor, town planner",
        "AI in civil engineering; AI for structural design; AI in quantity surveying",
    ),
    _g(
        "mechanical_engineering",
        "Mechanical engineering",
        "mechanical engineer, design engineer, maintenance engineer, hvac, cad, "
        "mechanical designer",
        "AI for mechanical engineers; AI in CAD and simulation",
    ),
    _g(
        "electrical_engineering",
        "Electrical and electronics",
        "electrical engineer, electronics engineer, embedded, hardware engineer, "
        "semiconductor, ic design, test engineer electronics, process engineer semiconductor",
        "AI in electronics design; AI for embedded systems; AI in semiconductor",
        technical=True,
    ),
    _g(
        "energy",
        "Oil, gas and energy",
        "oil, gas, petroleum, drilling, reservoir, energy, renewable, solar, power plant, "
        "utilities, offshore",
        "AI in oil and gas; AI in renewable energy",
    ),
    _g(
        "manufacturing",
        "Manufacturing and production",
        "production, manufacturing, plant, process engineer, quality engineer, quality control, "
        "qa/qc, operator, industrial engineer, lean, factory",
        "AI in manufacturing; AI for quality control; predictive maintenance AI",
    ),
    _g(
        "construction_property",
        "Construction and property",
        "construction, project engineer construction, contractor, property, real estate, "
        "estate agent, facilities, building manager, site supervisor, architect",
        "AI in construction; AI for real estate agents; AI in architecture",
    ),
    _g(
        "operations_logistics",
        "Operations, supply chain and logistics",
        "operations, supply chain, logistics, procurement, purchasing, warehouse, inventory, "
        "planner, shipping, freight, fleet, buyer",
        "AI in supply chain; AI for logistics planning; AI in procurement",
    ),
    _g(
        "project_management",
        "Project management",
        "project manager, programme manager, program manager, project coordinator, pmo, "
        "scrum master, delivery manager",
        "AI tools for project managers; AI project planning",
    ),
    _g(
        "consulting",
        "Consulting and strategy",
        "consultant, strategy, business analyst, management consultant, advisory, transformation",
        "AI for consultants; generative AI business strategy",
    ),
    _g(
        "admin_office",
        "Administration and office support",
        "admin, administrative, secretary, personal assistant, executive assistant, clerk, "
        "receptionist, office manager, data entry, coordinator",
        "AI tools for office work; AI for executive assistants; Copilot for Microsoft 365 tips",
    ),
    _g(
        "hospitality",
        "Hospitality and tourism",
        "hotel, hospitality, front office, guest relations, travel, tourism, tour, "
        "concierge, housekeeping, events, airline, cabin crew",
        "AI in hospitality; AI for hotels and travel",
    ),
    _g(
        "food_beverage",
        "Food and beverage",
        "chef, cook, kitchen, restaurant, barista, food and beverage, f&b, baker, "
        "food technologist",
        "AI for restaurants; AI in food and beverage",
    ),
    _g(
        "retail_ecommerce",
        "Retail and e-commerce",
        "retail, store manager, merchandiser, e-commerce, ecommerce, shop, cashier, "
        "visual merchandiser, category manager",
        "AI in retail; AI tools for e-commerce sellers",
    ),
    _g(
        "government",
        "Government and public service",
        "government, public service, civil servant, policy, ministry, municipal, "
        "pegawai, public sector, enforcement",
        "AI in government services; AI for public sector",
    ),
    _g(
        "science_research",
        "Science and lab research",
        "chemist, biologist, scientist, laboratory, lab, microbiologist, biotech, "
        "research and development, r&d",
        "AI in scientific research; AI for lab work",
    ),
    _g(
        "agriculture",
        "Agriculture and plantation",
        "agriculture, plantation, agronomist, farm, estate manager, aquaculture, "
        "livestock, horticulture",
        "AI in agriculture; AI for plantation management",
    ),
    _g(
        "transport_aviation",
        "Transport and aviation",
        "pilot, aviation, aircraft, driver, transport, rail, maritime, marine, port, air traffic",
        "AI in aviation; AI in transport and shipping",
    ),
    _g(
        "social_care",
        "Social work and counselling",
        "social worker, counsellor, counselor, psychologist, therapist, caregiver, "
        "community, welfare",
        "AI for counsellors and social workers; AI in mental health care",
    ),
    _g(
        "entrepreneurs",
        "Business owners and founders",
        "founder, co-founder, owner, entrepreneur, director, ceo, managing director, "
        "general manager, small business",
        "AI tools for small business owners; AI for startups",
    ),
    _g(
        "students_graduates",
        "Students and fresh graduates",
        "student, intern, internship, graduate, trainee, fresh graduate, undergraduate",
        "AI tools for students; AI skills for fresh graduates",
    ),
    _g(
        "everyday_work",
        "Any job: AI for everyday work",
        "",
        "AI tools for everyday work; ChatGPT Gemini Copilot new features",
    ),
)

BY_KEY: dict[str, ProfessionGroup] = {group.key: group for group in GROUPS}
FALLBACK = "everyday_work"
STUDENTS = "students_graduates"


def label_for(key: str) -> str:
    group = BY_KEY.get(key)
    return group.label if group else key


def is_technical(keys: list[str] | tuple[str, ...]) -> bool:
    return any(BY_KEY[key].technical for key in keys if key in BY_KEY)


def _normalise(text: str) -> str:
    return " " + re.sub(r"[^a-z0-9&/+]+", " ", text.casefold()).strip() + " "


def match_title(title: str | None) -> str | None:
    """The group a job title belongs to, by its longest matching keyword."""
    if not title:
        return None
    text = _normalise(title)
    best: tuple[int, str] | None = None
    for group in GROUPS:
        for keyword in group.keywords:
            if _normalise(keyword) in text and (best is None or len(keyword) > best[0]):
                best = (len(keyword), group.key)
    return best[1] if best else None
