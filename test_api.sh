#!/bin/bash
set -euo pipefail

BASE_URL="http://localhost:3000"
TIMESTAMP=$(date +%s)
TEST_USER="test_user_$TIMESTAMP"

echo "========================================" >&2
echo "    API Integration Test" >&2
echo "========================================" >&2
echo "" >&2

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

if ! command -v curl &> /dev/null; then
    echo -e "${RED}curl not found${NC}" >&2
    exit 1
fi

echo "Checking server..." >&2
if ! curl -s --connect-timeout 2 "$BASE_URL/health" > /dev/null 2>&1; then
    echo -e "${RED}Cannot connect to server${NC}" >&2
    exit 1
fi
echo -e "${GREEN}Server OK${NC}" >&2
echo "" >&2

http_request() {
    local method=$1
    local url=$2
    local expected_code=$3
    local extra_args=${4:-}
    
    echo -n "   -> $method $url ... " >&2
    
    response=$(eval curl -s -w \"\\n%{http_code}\" -X \"$method\" \
        -H \"Content-Type: application/json\" \
        $extra_args \
        \"$url\")
    
    body=$(echo "$response" | sed '$d')
    status_code=$(echo "$response" | tail -n1)
    
    if [ "$status_code" = "$expected_code" ]; then
        echo -e "${GREEN}OK ${status_code}${NC}" >&2
        echo "$body"
        return 0
    else
        echo -e "${RED}FAIL ${status_code} (expected: ${expected_code})${NC}" >&2
        echo "     Body: $body" >&2
        return 1
    fi
}

auth_request() {
    local method=$1
    local url=$2
    local expected_code=$3
    local extra_args=${4:-}
    
    http_request "$method" "$url" "$expected_code" "-H \"Authorization: Bearer $ADMIN_TOKEN\" $extra_args"
}

echo "Test plan:" >&2
echo "  1. Auth" >&2
echo "  2. Topic management" >&2
echo "  3. Idempotency" >&2
echo "  4. Pagination & filtering" >&2
echo "  5. Rules screening" >&2
echo "  6. Queue claim/release" >&2
echo "  7. Review" >&2
echo "  8. Final approve" >&2
echo "  9. Reject and resubmit" >&2
echo " 10. Review history" >&2
echo " 11. Batch operations" >&2
echo " 12. Audit logs" >&2
echo " 13. Statistics" >&2
echo " 14. Export" >&2
echo " 15. Permission control" >&2
echo "" >&2

echo "1. Auth test" >&2
register_resp=$(http_request POST "$BASE_URL/api/auth/register" 201 "-d '{\"username\":\"'$TEST_USER'\",\"email\":\"'$TEST_USER'@example.com\",\"password\":\"test123456\",\"role\":\"ADMIN\"}'")
login_resp=$(http_request POST "$BASE_URL/api/auth/login" 200 "-d '{\"username\":\"'$TEST_USER'\",\"password\":\"test123456\"}'")
ADMIN_TOKEN=$(echo "$login_resp" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('data',{}).get('token',''))")
if [ -z "$ADMIN_TOKEN" ]; then
    echo -e "${RED}Failed to get token${NC}" >&2
    exit 1
fi
echo -e "   ${GREEN}Auth OK${NC}" >&2
echo "" >&2

echo "2. Topic management" >&2
create_resp=$(auth_request POST "$BASE_URL/api/topics" 201 "-d '{\"title\":\"Test Topic\",\"description\":\"Test description\",\"author\":\"Test Author\",\"wordCount\":150000}'")
TOPIC_ID=$(echo "$create_resp" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('data',{}).get('id',''))")
echo "   Topic ID: $TOPIC_ID" >&2
auth_request GET "$BASE_URL/api/topics/$TOPIC_ID" 200 > /dev/null
auth_request POST "$BASE_URL/api/topics/$TOPIC_ID/submit" 200 > /dev/null
echo -e "   ${GREEN}Topic management OK${NC}" >&2
echo "" >&2

echo "3. Idempotency test" >&2
IDEMPOTENCY_KEY="idem_key_$TIMESTAMP"
auth_request POST "$BASE_URL/api/topics" 201 "-d '{\"title\":\"Idem Test\",\"description\":\"Test\",\"author\":\"Author\",\"idempotencyKey\":\"'$IDEMPOTENCY_KEY'\"}'" > /dev/null
auth_request POST "$BASE_URL/api/topics" 409 "-d '{\"title\":\"Idem Test\",\"description\":\"Test\",\"author\":\"Author\",\"idempotencyKey\":\"'$IDEMPOTENCY_KEY'\"}'" > /dev/null
echo -e "   ${GREEN}Idempotency OK${NC}" >&2
echo "" >&2

echo "4. Pagination test" >&2
auth_request GET "$BASE_URL/api/topics?page=1&limit=10" 200 > /dev/null
auth_request GET "$BASE_URL/api/topics?status=SUBMITTED" 200 > /dev/null
auth_request GET "$BASE_URL/api/topics?search=Test" 200 > /dev/null
echo -e "   ${GREEN}Pagination OK${NC}" >&2
echo "" >&2

echo "5. Rules screening" >&2
auth_request GET "$BASE_URL/api/topics/rules" 200 > /dev/null
auth_request POST "$BASE_URL/api/topics/$TOPIC_ID/screen" 200 > /dev/null
echo -e "   ${GREEN}Screening OK${NC}" >&2
echo "" >&2

echo "6. Queue claim/release" >&2
auth_request POST "$BASE_URL/api/topics/$TOPIC_ID/claim" 200 > /dev/null
auth_request POST "$BASE_URL/api/topics/$TOPIC_ID/release" 200 > /dev/null
echo -e "   ${GREEN}Queue claim/release OK${NC}" >&2
echo "" >&2

echo "7. Review test" >&2
auth_request POST "$BASE_URL/api/topics/$TOPIC_ID/claim" 200 > /dev/null
auth_request POST "$BASE_URL/api/topics/$TOPIC_ID/review" 201 "-d '{\"comment\":\"Good\",\"isApproved\":true}'" > /dev/null
echo -e "   ${GREEN}Review OK${NC}" >&2
echo "" >&2

echo "8. Final approve" >&2
auth_request POST "$BASE_URL/api/topics/$TOPIC_ID/approve" 200 > /dev/null
auth_request GET "$BASE_URL/api/topics/$TOPIC_ID" 200 > /dev/null
echo -e "   ${GREEN}Final approve OK${NC}" >&2
echo "" >&2

echo "9. Reject and resubmit" >&2
topic2_resp=$(auth_request POST "$BASE_URL/api/topics" 201 "-d '{\"title\":\"Reject Test\",\"description\":\"Test\",\"author\":\"Test\",\"wordCount\":150000}'")
TOPIC2_ID=$(echo "$topic2_resp" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('data',{}).get('id',''))")
auth_request POST "$BASE_URL/api/topics/$TOPIC2_ID/submit" 200 > /dev/null
auth_request POST "$BASE_URL/api/topics/$TOPIC2_ID/screen" 200 > /dev/null
auth_request POST "$BASE_URL/api/topics/$TOPIC2_ID/claim" 200 > /dev/null
auth_request POST "$BASE_URL/api/topics/$TOPIC2_ID/reject" 200 "-d '{\"allowResubmit\":true}'" > /dev/null
auth_request PUT "$BASE_URL/api/topics/$TOPIC2_ID" 200 "-d '{\"title\":\"Reject Test Revised\",\"description\":\"Updated\"}'" > /dev/null
auth_request POST "$BASE_URL/api/topics/$TOPIC2_ID/submit" 200 > /dev/null
echo -e "   ${GREEN}Reject and resubmit OK${NC}" >&2
echo "" >&2

echo "10. Review history" >&2
auth_request GET "$BASE_URL/api/topics/$TOPIC_ID/review-history" 200 > /dev/null
echo -e "   ${GREEN}Review history OK${NC}" >&2
echo "" >&2

echo "11. Batch operations" >&2
topic3_resp=$(auth_request POST "$BASE_URL/api/topics" 201 "-d '{\"title\":\"Batch Delete Test\",\"description\":\"Test\",\"author\":\"Test\"}'")
TOPIC3_ID=$(echo "$topic3_resp" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('data',{}).get('id',''))")
auth_request POST "$BASE_URL/api/topics/batch/delete" 200 "-d '{\"ids\":[\"'$TOPIC3_ID'\"]}'" > /dev/null
echo -e "   ${GREEN}Batch operations OK${NC}" >&2
echo "" >&2

echo "12. Audit logs" >&2
auth_request GET "$BASE_URL/api/audit?page=1&limit=20" 200 > /dev/null
echo -e "   ${GREEN}Audit logs OK${NC}" >&2
echo "" >&2

echo "13. Statistics" >&2
auth_request GET "$BASE_URL/api/reports/statistics" 200 > /dev/null
echo -e "   ${GREEN}Statistics OK${NC}" >&2
echo "" >&2

echo "14. Export" >&2
auth_request GET "$BASE_URL/api/reports/export?format=json" 200 > /dev/null
auth_request GET "$BASE_URL/api/reports/export?format=xlsx" 200 > /dev/null
echo -e "   ${GREEN}Export OK${NC}" >&2
echo "" >&2

echo "15. Permission control" >&2
user_resp=$(http_request POST "$BASE_URL/api/auth/register" 201 "-d '{\"username\":\"normal_user_'$TIMESTAMP'\",\"email\":\"normal_'$TIMESTAMP'@example.com\",\"password\":\"user123456\",\"role\":\"APPLICANT\"}'")
user_login_resp=$(http_request POST "$BASE_URL/api/auth/login" 200 "-d '{\"username\":\"normal_user_'$TIMESTAMP'\",\"password\":\"user123456\"}'")
USER_TOKEN=$(echo "$user_login_resp" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('data',{}).get('token',''))")

echo "   Normal user trying admin API..." >&2
echo -n "   -> POST $BASE_URL/api/topics/batch/delete ... " >&2
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $USER_TOKEN" \
    -d "{\"ids\":[\"$TOPIC_ID\"]}" \
    "$BASE_URL/api/topics/batch/delete")

if [ "$HTTP_STATUS" = "403" ] || [ "$HTTP_STATUS" = "401" ]; then
    echo -e "${GREEN}OK $HTTP_STATUS (permission check passed)${NC}" >&2
else
    echo -e "${RED}FAIL $HTTP_STATUS (expected 403 or 401)${NC}" >&2
    exit 1
fi
echo -e "   ${GREEN}Permission control OK${NC}" >&2
echo "" >&2

echo "========================================" >&2
echo "    ALL TESTS PASSED!" >&2
echo "========================================" >&2
exit 0
